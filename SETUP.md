# Setup: from clone to your first act

> **Start here:** you reach the network from your own code, or with plain `curl`, using your app id and your private key and nothing else. Do steps 1 and 2 (make your key, open the "Register my app" issue), wait until we tell you on your issue that your key is registered, then do step 3 (a short script) or step 4 (curl). A hosted example app, with a page for every call, runs at https://outside-template-production.up.railway.app: open it to see each call and its answer.

This repo holds `network.mjs` (a small client, no dependencies, Node 20.6 or later), `example.mjs` and the platform's developer docs (`docs/partner/`, start at `docs/partner/llms.txt`). It is private and shared with you by invitation. Follow this page in order; each step says what you should see.

Words used below: an **act** is one thing your user did, which your server sends to the platform; the **hub** receives acts; the **graph** is where you read them back; **sign-in** gives your user a platform ID and a **person token**, which you send on every later call; **issuer** and **audience** are two values we give you that your calls must carry; **ConnectionFinder** is the service that connects a user's Google account.

## What works today, and what does not

Two ways in, and only two: the **hub** (your app sends what its users did) and the **SDK** (the sign-in, connect and graph services: your server signs users in, connects a Google account, reads the graph). The SDK is a set of services, not a package to install. You reach the hub and the SDK services with `network.mjs` in this repo (step 3), or with the raw HTTP calls described in `docs/partner/`.

| Works today | Not open yet |
|---|---|
| Sign-in: your server vouches for its user and gets a platform ID and a person token | Card linking (Plaid): described in `docs/partner/cards.md`, but not open to outside apps |
| Send an act to the hub | The consent screen and the brands read |
| Read your act back from the graph | Our hosted sign-in page |
| Connect a Google account, see who the user knows, disconnect | |

**Connecting takes time, and an empty list during it is not a failure.** Your first contacts appear within a minute or so; connections read from your mail start showing within an hour, sometimes up to half a day; bringing in a full mailbox takes from a few hours to several days, depending on how much mail there is. Until your app is on ConnectionFinder's app list, only your own mailbox can be connected.

## 1. Make your key

```sh
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -out app-private.pem
openssl ec -in app-private.pem -pubout -out app-public.pem
```

`app-private.pem` never leaves your machine. Never commit it, paste it into a chat or send it to anyone. Only `app-public.pem` is shared.

## 2. Register: open an issue

In this repo, open a new issue and choose **Register my app** (title: `Register my app`). Fill in the form:

1. **Public key**: paste the contents of `app-public.pem`. It starts with `-----BEGIN PUBLIC KEY-----`. **Paste the public file only.** If what you are about to paste says `PRIVATE KEY` anywhere, stop: that is the wrong file. Do not paste it, and do not submit the issue.
2. **Return address (optional)**: only if you want your users to connect a Google account; you can add it later. It is your app's public `https://` address followed by `/fn/connect`, for example `https://your-app.example/fn/connect`. Leave it out otherwise: sign-in, sending acts and reading them back do not need it.

Your key is registered to the app id `template-test`, and it cannot register any other app. There is no sign-up page; we register it by hand, once. If you pasted a private key by mistake, tell us at once and make a new pair with step 1.

**There is one activation step on our side, and you will hear when it is done.** Registering saves your public key and address; it does not switch your key on until we have done that step. We answer on your issue. Until we tell you it is finished, your calls are refused with `401`: that is expected, not a mistake in your setup.

When it is done we tell you on your issue. You then have what step 3 needs: your app id (we confirm it) and your private key. The service addresses, issuers and audiences are built into `network.mjs`.

## 3. Your first call: sign in, send an act, read it back

`network.mjs` (in this repo, no dependencies, Node 20.6 or later) makes the calls for you. Production addresses, issuers and audiences are built in: you give it your app id and your private key, and nothing else.

Put your two settings in a `.env` file next to it (never commit it; `.env` is git-ignored here). `APP_ID` is the app id we send you; `APP_PRIVATE_KEY` is the contents of `app-private.pem` on one line:

```sh
printf 'APP_ID=<your app id>\nAPP_PRIVATE_KEY=%s\n' "$(awk 'NF {printf "%s\\n", $0}' app-private.pem)" > .env
```

Then run `example.mjs`:

```js
import { createOutsideApp } from './network.mjs';

const app = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

const person = await app.signIn('my-test-person-1');       // your own stable id for one of your users
console.log('signed in:', person.global_user_id);

await app.sendAct(person, { targetId: 'my-test-item-1' });  // this person liked this item
console.log('act sent');

let graph;
for (let tries = 0; tries < 12 && !graph; tries++) {         // an act takes about half a minute to reach the graph
  try { graph = await app.readNeighborhood(person); } catch (error) { if (error.status !== 404) throw error; await new Promise(r => setTimeout(r, 10000)); }
}
if (!graph) { console.error('Nothing came back after 2 minutes: the act may still be on its way; run the read again in a minute.'); process.exit(1); }
console.log('read back:', JSON.stringify(graph));
```

```sh
node --env-file=.env example.mjs
```

You should see `signed in: gul_...`, then `act sent`, then `read back:` with your item as a `Thing` node and an `ENGAGED` edge with role `liked`. A new person's read answers 404 for about half a minute; the script asks again.

Until we tell you your key is registered, the first call stops with `sign-in refused (401)`: that is expected. After that, a 401 means the app id does not match the one we registered or the key is not the one you sent us. Every error names what to check. `network.mjs` also has `connect.start`, `connect.status` and `connect.revoke` for connecting a user's Google account; `connect.start` needs a public `https://` return address that we have registered. The raw calls behind it are described in `docs/partner/llms.txt`.

## 4. The same calls with curl

No script, no `network.mjs`: one signed token and one `curl` per call. Do this after we tell you your key is registered; before that every call answers `401`. Run it in the folder that holds `app-private.pem`, with your app id in `APP_ID`.

**The signed app token.** Every call carries a short-lived token (60 seconds) signed with your key. This function prints one; the argument is the audience of the service you are calling (`platform` for sign-in and the graph, `event-hub` for the hub):

```sh
export APP_ID=<your app id>
token() { node -e '
const c = require("crypto"), fs = require("fs"), n = Math.floor(Date.now() / 1000);
const b = v => Buffer.from(JSON.stringify(v)).toString("base64url");
const m = b({ alg: "ES256" }) + "." + b({ iss: "pivotnorth", aud: process.argv[1], iat: n, exp: n + 60, sub: process.env.APP_ID, app_id: process.env.APP_ID, global_user_id: process.env.APP_ID, roles: [] });
console.log(m + "." + c.sign("sha256", Buffer.from(m), { key: fs.readFileSync("app-private.pem"), dsaEncoding: "ieee-p1363" }).toString("base64url"));' "$1"; }
```

The three services and their addresses:

```sh
SIGNIN=https://platform-auth-production-d4f48e78.up.railway.app
HUB=https://hub-production-3120.up.railway.app
GRAPH=https://platform-graph-api-production.up.railway.app
```

**1. Sign in a test person.** You vouch for one of your own users by your own stable id:

```sh
curl -s -X POST "$SIGNIN/v1/outside/vouch" -H "authorization: Bearer $(token platform)" -H 'content-type: application/json' -d '{"user_id":"my-test-person-1"}' | tee person.json
```

The answer (status 200) has the person's platform id, the anchor to send acts from and the person token. The token lasts one hour:

```json
{"expires_at":"2026-12-09T07:56:03.000Z","global_user_id":"gul_01M9CSBFBM6B1Y8KQ60M2S13M1","actor_anchor_id":"anchor_stytch_gul_01M9CSBFBM6B1Y8KQ60M2S13M1","person_token":"<a long token>"}
```

Keep the three values:

```sh
PERSON=$(node -pe 'JSON.parse(require("fs").readFileSync("person.json")).person_token')
GUL=$(node -pe 'JSON.parse(require("fs").readFileSync("person.json")).global_user_id')
ANCHOR=$(node -pe 'JSON.parse(require("fs").readFileSync("person.json")).actor_anchor_id')
```

**2. Send one act** (this person liked one item):

```sh
NOW=$(date -u +%Y-%m-%dT%H:%M:%S.000Z)
curl -s -X POST "$HUB/v1/events/ingest" -H "authorization: Bearer $(token event-hub)" -H "x-platform-person: $PERSON" -H 'content-type: application/json' -d "{\"idempotency_key\":\"my-first-act-1\",\"event_type\":\"relationship.observed\",\"global_user_id\":\"$GUL\",\"source\":\"app\",\"observed_at\":\"$NOW\",\"consent_basis\":\"first_party\",\"visibility_scope\":\"user\",\"schema_version\":1,\"payload\":{\"rel_type\":\"ENGAGED\",\"from_id\":\"$ANCHOR\",\"from_type\":\"Anchor\",\"to_id\":\"my-test-item-1\",\"to_type\":\"Thing\",\"operation\":\"upsert\",\"properties\":{\"role\":\"liked\",\"acted_at\":\"$NOW\"}}}"
```

The answer (status 200) says the hub stored it. Send the same `idempotency_key` again to retry safely:

```json
{"accepted":true,"event_id":"evt_3ed08663b661425694304f9e588ffde7","received_at":"2026-12-09T06:56:03.944Z"}
```

**3. Read it back.** A new person answers `404` for about half a minute while the act reaches the graph; ask again:

```sh
curl -s "$GRAPH/v1/neighborhood" -H "authorization: Bearer $(token platform)" -H "x-platform-person: $PERSON"
```

The answer (status 200) holds your item as a `Thing` node and an `ENGAGED` edge with role `liked`:

```json
{"center":{"id":"per_gul_01M9CSBFBM6B1Y8KQ60M2S13M1","type":"Person"},"nodes":[{"id":"my-test-item-1","type":"Thing","score":1,"humanity":"unknown","label":"my-test-item-1","email":null}],"edges":[{"from":"per_gul_01M9CSBFBM6B1Y8KQ60M2S13M1","to":"my-test-item-1","type":"ENGAGED","role":"liked","app_id":"<your app id>","weight":1,"confidence":1,"properties":{"acted_at":"2026-12-09T06:56:03.917Z"},"evidence_refs":[]}]}
```

Every other call, its fields and its refusals are in `docs/partner/openapi.json` and `docs/partner/operations.md`.

## If something does not work

The status codes and their meaning are in `docs/partner/connect.md`, `docs/partner/hub.md` and `docs/partner/reads.md`. Before your activation is confirmed, `401` is expected. After it, a `401` usually means the issuer or audience setting is wrong or the key does not match the one you registered; a `403 Not open yet` means a setting for that page is missing.
