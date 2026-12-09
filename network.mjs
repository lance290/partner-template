// network.mjs: call the Serendipity Network from your own server code. No dependencies, Node 20.6 or later.
//
//   import { createOutsideApp } from './network.mjs';
//   const app = createOutsideApp({ appId: 'your-app-id', privateKey: process.env.APP_PRIVATE_KEY });
//   const person = await app.signIn('your-own-stable-user-id');
//   await app.sendAct(person, { targetId: 'your-item-id' });
//   const graph = await app.readNeighborhood(person);
//
// The production addresses, issuers and audiences are built in. You give an app id and your private key (the
// contents of app-private.pem, or a JSON JWK). The key never leaves your server: it only signs a token, per call.
import { createPrivateKey, randomUUID, sign } from 'node:crypto';

// What the platform runs today. Override one with `services: { GRAPH: { url: '...' } }` (for a local test).
export const PRODUCTION = {
  SIGNIN: { url: 'https://platform-auth-production-d4f48e78.up.railway.app', issuer: 'pivotnorth', audience: 'platform' },
  HUB: { url: 'https://hub-production-3120.up.railway.app', issuer: 'pivotnorth', audience: 'event-hub' },
  GRAPH: { url: 'https://platform-graph-api-production.up.railway.app', issuer: 'pivotnorth', audience: 'platform' },
  CONNECT: { url: 'https://connectionfinder.net', issuer: 'pivotnorth', audience: 'platform' },
  ADNET: { url: 'https://ad-network-links-sarglom3fq-uc.a.run.app', issuer: 'pivotnorth', audience: 'ad-network' },
};

export class NetworkError extends Error {
  constructor(message, details = {}) { super(message); this.name = 'NetworkError'; Object.assign(this, details); }
}

function loadKey(privateKey) {
  if (typeof privateKey !== 'string' || !privateKey.trim()) {
    throw new NetworkError('privateKey is missing: pass the contents of app-private.pem (SETUP.md step 1).');
  }
  let key;
  try {
    const raw = privateKey.trim();
    key = createPrivateKey(raw.startsWith('{') ? { key: JSON.parse(raw), format: 'jwk' } : raw.replaceAll('\\n', '\n'));
  } catch {
    throw new NetworkError('privateKey could not be read: it must be the contents of app-private.pem (begins with -----BEGIN PRIVATE KEY-----) or a JSON JWK.');
  }
  if (key.asymmetricKeyType !== 'ec' || key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') {
    throw new NetworkError('privateKey is not a P-256 key: make a new pair with the two openssl lines in SETUP.md step 1.');
  }
  return key;
}

export function createOutsideApp({ appId, privateKey, services = {}, timeoutMs = 10000 } = {}) {
  if (typeof appId !== 'string' || !appId) throw new NetworkError('appId is missing: pass the app id we gave you.');
  const key = loadKey(privateKey);
  const config = Object.fromEntries([...new Set([...Object.keys(PRODUCTION), ...Object.keys(services)])].map(name => [name, { ...(PRODUCTION[name] || {}), ...(services[name] || {}) }]));

  // One short-lived token per call, signed with your own key. Roles are never sent: you cannot claim any.
  function token(service) {
    const now = Math.floor(Date.now() / 1000);
    const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const { issuer, audience } = config[service];
    const message = `${enc({ alg: 'ES256' })}.${enc({ iss: issuer, aud: audience, iat: now, exp: now + 60, sub: appId, app_id: appId, global_user_id: appId, roles: [] })}`;
    return `${message}.${sign('sha256', Buffer.from(message), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  }

  // Low level: returns { status, body } for any answer, throws NetworkError only when nothing answered.
  async function request(service, method, path, body, person, extraHeaders = {}) {
    if (!config[service]) throw new NetworkError(`unknown service ${service}`);
    const headers = { ...extraHeaders, authorization: `Bearer ${token(service)}` };
    if (person) headers['x-platform-person'] = typeof person === 'string' ? person : person.person_token;
    if (body !== undefined) headers['content-type'] = 'application/json';
    let response;
    try {
      response = await fetch(new URL(path, config[service].url), {
        method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new NetworkError(`${service} did not answer (${method} ${path}): ${error.cause?.code || error.cause?.message || error.message}. Check the address and your network.`, { service });
    }
    const text = await response.text();
    let answer; try { answer = JSON.parse(text); } catch { answer = text; }
    return { status: response.status, body: answer };
  }

  // Refusals say what to look at. 401 before we have activated your key is expected.
  async function ok(what, service, method, path, body, person) {
    const result = await request(service, method, path, body, person);
    if (result.status >= 200 && result.status < 300) return result.body;
    const reason = result.status === 401
      ? 'refused (401): your key is not registered and activated yet, or the app id does not match the one we registered'
      : result.status === 403 ? 'refused (403): this app may not make this call'
      : result.status === 404 && service === 'GRAPH' ? 'answered 404: nothing for this person yet; an act takes about half a minute to reach the graph, so ask again shortly'
      : `failed (${result.status})`;
    throw new NetworkError(`${what} ${reason}.`, { status: result.status, body: result.body });
  }

  const personOf = person => {
    if (!person?.person_token || !person.global_user_id || !person.actor_anchor_id) {
      throw new NetworkError('person is missing: pass what signIn returned.');
    }
    return person;
  };

  return {
    request,
    // Sign in: you vouch for one of YOUR users by your own stable id. Returns { person_token, global_user_id, actor_anchor_id, expires_at }.
    async signIn(userId) {
      if (typeof userId !== 'string' || !userId) throw new NetworkError('signIn needs your own stable user id (a non-empty string).');
      const person = await ok('sign-in', 'SIGNIN', 'POST', '/v1/outside/vouch', { user_id: userId });
      for (const field of ['person_token', 'global_user_id', 'actor_anchor_id', 'expires_at']) {
        if (typeof person?.[field] !== 'string') throw new NetworkError(`sign-in answered without ${field}.`, { body: person });
      }
      return person;
    },
    // Send one act: this person did something to one item. Send the same idempotencyKey again to retry safely.
    async sendAct(person, { targetId, targetType = 'Thing', role = 'liked', idempotencyKey = randomUUID() } = {}) {
      personOf(person);
      if (typeof targetId !== 'string' || !targetId.trim()) throw new NetworkError('sendAct needs targetId: your own id for the item.');
      const at = new Date().toISOString();
      const event = {
        idempotency_key: idempotencyKey, event_type: 'relationship.observed', global_user_id: person.global_user_id, source: 'app',
        observed_at: at, consent_basis: 'first_party', visibility_scope: 'user', schema_version: 1,
        payload: { rel_type: 'ENGAGED', from_id: person.actor_anchor_id, from_type: 'Anchor', to_id: targetId, to_type: targetType, operation: 'upsert', properties: { role, acted_at: at } },
      };
      return ok('send-act', 'HUB', 'POST', '/v1/events/ingest', event, person);
    },
    // Read back what this person did. A new person answers 404 until the act reaches the graph (thrown here as a NetworkError with status 404).
    async readNeighborhood(person, { types } = {}) {
      personOf(person);
      // No types filter: the answer carries every edge type this person's edges hold. Pass types only to narrow it.
      return ok('read', 'GRAPH', 'GET', types ? `/v1/neighborhood?types=${encodeURIComponent(types)}` : '/v1/neighborhood', undefined, person);
    },
    connect: {
      // returnTo: your public https address (registered with us); the user is sent to Google and back there.
      async start(person, { returnTo }) {
        personOf(person);
        if (typeof returnTo !== 'string' || !returnTo.startsWith('https://')) throw new NetworkError('connect.start needs returnTo: a public https:// address of your app, registered with us.');
        return ok('connect', 'CONNECT', 'POST', '/v1/connect/google/start', { return_to: returnTo, intent: 'read' }, person);
      },
      async status(person) { personOf(person); return ok('connect status', 'CONNECT', 'GET', '/v1/connect/status', undefined, person); },
      async revoke(person, consentId) {
        personOf(person);
        return ok('connect revoke', 'CONNECT', 'POST', '/v1/connect/google/revoke', { consent_id: consentId }, person);
      },
    },
  };
}
