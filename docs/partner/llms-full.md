# Platform developer documentation

**Sign-in: bring your own, or use ours.** Bring your own (Stytch, Clerk, Auth0, Google, or your own): your server makes one call, and we never ask for your users' passwords. No sign-in of your own: use ours, a code we email your user. Snippets: [Your users' platform IDs](sign-in.md).

Integration reference for an app using its own key. Keys are issued by us after review.

Two things you need before anything works: a **registration**, because without it you have no keys and no call here can be made (see [App keys](app-keys.md)); and, to let a user connect their Google account, a **public `https://` return address** in your app that is registered with us, because the user is sent back to it ([ConnectionFinder](connect.md)). A local address does not work for connecting.

## What an app does, in order

1. Get registered: [App keys](app-keys.md).
2. Your server signs its user in and gets a person token: [Your users' platform IDs](sign-in.md).
3. Send one thing the user did: [Event Hub](hub.md).
3b. Receive your own events at your server, signed: [Events](events.md).
4. Read it back from the graph: [Graph reads](reads.md), "Read what the user did".
5. Let the user connect their Google account: [ConnectionFinder](connect.md).
6. Show the user who they know, and why: [Graph reads](reads.md), "Who the user knows".
7. Let the user disconnect: [ConnectionFinder](connect.md), "Disconnect".
8. Let the user link a card: [Link a card](cards.md). **Not open yet.**

There are two doors into the platform, and only two: the hub, where your app sends what its users did ([Event Hub](hub.md)), and the SDK (a set of services, not a package to install), through which it signs users in, connects accounts, reads the graph and links a card ([Components](components.md)). Both are plain HTTP calls made by your server. There is nothing to install.

## What works today

Two ways in, and only two: the hub (your app sends what its users did) and the SDK services (sign users in, connect a Google account, read the graph; not a package to install).

- **Open:** your server signs its user in (a platform ID and a person token come back); send an act; read it back from the graph; connect a user's Google account and disconnect it; read who the user knows.
- **Connecting takes time, and that is not a failure:** your first contacts appear within a minute or so; connections read from mail start showing within an hour, sometimes up to half a day; the full mailbox takes from a few hours to several days. Details: [ConnectionFinder](connect.md).
- **Not open yet:** card linking (Plaid), the consent screen and the brands read. See [Coming](coming.md).

## Pages

- [App keys](app-keys.md): registration, keys and token signing.
- [Your users' platform IDs](sign-in.md): sign a user in.
- [Event Hub](hub.md): send acts.
- [Events](events.md): what you may send, subscribe, receive the signed webhook, replay.
- [Edge types and roles](roles.md): every registered role, generated from the platform's registry.
- [ConnectionFinder](connect.md): connect, check and disconnect a user's Google account.
- [Graph reads](reads.md): read what the user did and who the user knows.
- [Search](search.md): search the public graph with your app key alone.
- [Link a card](cards.md): send the user to link a card (not open yet).
- [Data rules](data.md): what may be done with a user's data.
- [Coming](coming.md): not yet open (the consent screen, the brands read).
- [Components](components.md): generated package index.
- API descriptions (OpenAPI 3.1), for generating a client: [Event Hub](openapi-hub.json), [ConnectionFinder](openapi-connect.json), [Graph reads](openapi-graph.json), [Sign-in](openapi-sign-in.json).
- Every call in one table: [Operations](operations.md). Every API description as one OpenAPI 3.1 document: [openapi.json](openapi.json). Every page above in one file, for one fetch: [llms-full.md](llms-full.md).


=====  sign-in.md  =====

# Your users' platform IDs

## Sign-in: bring your own, or use ours

- **Bring your own** (Stytch, Clerk, Auth0, Google, or your own): after your sign-in, your server makes one call. We never ask for your users' passwords.
- **No sign-in of your own? Use ours:** we email your user a code.

## Bring your own: one call

Once, in your project (Node 20.6 or later). `APP_ID` and `APP_PRIVATE_KEY` come from [registering your app](app-keys.md); calls answer `401` until we tell you your key is switched on.

```sh
curl -O https://raw.githubusercontent.com/lance290/partner-template/main/network.mjs
```

Put `APP_ID` and `APP_PRIVATE_KEY` in your `.env`. `network.mjs` signs the app token for you. Then, in a route where your user is signed in, take the snippet for your provider. `network.signIn` makes the call, `POST /v1/outside/vouch`, and returns the person.

### Stytch

```js
import { createOutsideApp } from './network.mjs';
const network = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

// In your route. `stytch` is the Stytch client you already have.
const { session } = await stytch.sessions.authenticate({ session_token: req.cookies.stytch_session });
const person = await network.signIn(session.user_id);
```

### Clerk

```js
import { createOutsideApp } from './network.mjs';
import { getAuth } from '@clerk/express';
const network = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

// In your route, behind the clerkMiddleware() you already use.
const { userId } = getAuth(req);
if (!userId) return res.sendStatus(401);
const person = await network.signIn(userId);
```

### Auth0

```js
import { createOutsideApp } from './network.mjs';
const network = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

// In your route, behind express-openid-connect's requiresAuth().
const person = await network.signIn(req.oidc.user.sub);
```

### Google

```js
import { createOutsideApp } from './network.mjs';
const network = createOutsideApp({ appId: process.env.APP_ID, privateKey: process.env.APP_PRIVATE_KEY });

// In your route. `google` is your google-auth-library OAuth2Client and `googleClientId` its client id.
const ticket = await google.verifyIdToken({ idToken: req.body.credential, audience: googleClientId });
const person = await network.signIn(ticket.getPayload().sub);
```

### Anything else

Check your own session, then `await network.signIn(yourUserId)`.

## Use ours: the hosted sign-in page

Send the user to `GET /v1/outside/sign-in` and exchange the code they come back with: the steps are under [Hosted sign-in page](sign-in.md). The "Sign in" button on the [hosted example](https://outside-template-production.up.railway.app) does exactly this.

## Your server signs the user in (open)

Your app signs the user in however it already does, then your server tells us who they are. We return that user's platform ID and a person token.

`POST /v1/outside/vouch` on the sign-in base address, with `Authorization: Bearer <app token>` (audience `platform`, see [App keys](app-keys.md)) and `Content-Type: application/json`:

```json
{ "user_id": "your-own-stable-id-for-this-user" }
```

- `user_id`: 1 to 256 characters. The same value always gives the same platform user in your app, compared exactly. Use an opaque ID that you generate and never reuse, not an email address or a name.
- You are stating that this person signed in to your app. Call it only after you have checked that.
- Only people sign in this way, not organizations or venues. `actor_kind` may be left out; any value other than `person` is refused.

`200` returns:

```json
{ "person_token": "…", "expires_at": "…", "global_user_id": "…", "actor_anchor_id": "…" }
```

- `global_user_id`: this user's platform ID in your app. Another app gets a different ID.
- `actor_anchor_id`: this user's actor anchor ID. Use it as `from_id` when you [send an act](hub.md).
- `person_token`: send it as `x-platform-person` on every call made for this user. It is an ES256 JWT with claims `app_id`, `global_user_id` and `actor_kind` (`person`), valid for one hour. Treat it as opaque: you only send it back, and you do not have to verify it. If you want to, its public key is at `GET /v1/outside/keys`.
- `expires_at`: when `person_token` expires. Then call vouch again with the same `user_id`.

Refusals, as `{"error":{"code":"…","message":"…"}}`: `401` your app token was not accepted (or your app is not registered for sign-in); `400` the body is not valid; `429` more than 60 calls a minute for your app, or 120 from one address; `409` or `503` sign-in is not available right now, try later.

## Hosted sign-in page

For apps that want us to sign the user in with a code sent to their email, so your app never handles a password or the code.

1. Send the user's browser to `GET /v1/outside/sign-in` on the sign-in base address, with `app_id`, `return_to` (a registered address) and `state` (your own value, 1–512 characters).
2. The browser returns to `return_to` with `code` and `state` added. Check that `state` is the one you sent.
3. Within 120 seconds your server calls `POST /v1/outside/token` with your app token and body `{"code":"…"}`. A code works once. `200` returns the same four fields as vouch (`person_token`, `expires_at`, `global_user_id`, `actor_anchor_id`).

=====  app-keys.md  =====

# App keys

Keys are issued by us after review. All calls come from your server over HTTPS. The private key stays on your server.

## Registration

You make an EC P-256 key pair and give us the **public** key only, for example:

```sh
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -out app-private.pem
openssl ec -in app-private.pem -pubout -out app-public.pem
```

You also give us one or more return addresses: full `https://` addresses of pages in your app. Hosted sign-in will match them exactly; [connecting an account](connect.md) also accepts a path below one. At least one is needed even if you only sign users in from your server. If you will connect accounts, register your connect page.

We give you: your app ID, the base address of each service you call (the hub, and the SDK services: sign-in, connect, graph and card-linking), the issuer value, and how your act targets are identified. The base address comes with your key, one per service.

## Your app token

Your app signs one kind of token: its own, as an ES256 JWT with protected header `{"alg":"ES256"}`. Any JWT library does this.

| Claim | Value |
|---|---|
| `iss` | the issuer value we gave you |
| `aud` | the service you are calling, from the table below |
| `iat`, `exp` | now, and a short time later (60 seconds is enough) |
| `sub`, `app_id`, `global_user_id` | your app ID |
| `roles` | `[]` |

`sub`, `app_id` and `global_user_id` are all your app ID. Send `roles: []`. Never put a user's ID or a role in it.

| Service | `aud` |
|---|---|
| Sign-in | `platform` |
| Event Hub | `event-hub` |
| ConnectionFinder | `platform` |
| Graph reads | `platform` |

Send it as `Authorization: Bearer <app token>`.

## Calls for a user

A call made for a user also carries `x-platform-person: <person_token>`, the token from [sign-in](sign-in.md). The user is taken from that token only, and a call for a user without it is refused. The token lasts one hour. Never send it, or your app token, to a browser.

## Limits and retries

A `429` means wait and try again; honour `Retry-After` when it is present. Limits are listed on each page. More than 20 failed authentications in a minute from one address also answers `429`, so fix a `401` before retrying.

=====  connect.md  =====

# ConnectionFinder: connect a user's Google account

Paths are on the ConnectionFinder base address, which comes with your key. The access is read only. Every call below is made by your server, for a user: send `Authorization: Bearer <app token>` (audience `platform`, see [App keys](app-keys.md)), `x-platform-person: <person_token>`, and `Content-Type: application/json` on a `POST`. Your return address must be registered with us.

## Start

`POST /v1/connect/google/start`

```json
{"return_to":"https://yourapp.example/connect","intent":"read"}
```

- `intent` is required and must be `read`.
- `return_to` must be at or under a registered address (same scheme, host and port; same path or below it).

`200` returns `provider`, `redirect_url`, `state_id` and `expires_at`. Send the user's browser to `redirect_url`. The link works once and expires after 10 minutes. Google asks to read the user's mail, contacts and calendar: the link requests `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/contacts.readonly` and `https://www.googleapis.com/auth/calendar.readonly`, plus `openid`, `https://www.googleapis.com/auth/userinfo.email` and `https://www.googleapis.com/auth/userinfo.profile` to identify the account. What the connection brings in is visible to your app and that user.

## The return to your app

The user comes back to your `return_to`, with its query string and fragment removed:

| What happened | Where they arrive |
|---|---|
| Connected, everything granted | `<return_to>` |
| Connected, some boxes left unchecked | `<return_to>?partial_scopes=…` (what was **not** granted) |
| They pressed Cancel at Google | `<return_to>?error=cancelled` |
| It failed | `<return_to>?error=failed` |

- `partial_scopes` is one query value: the short names `calendar.readonly`, `contacts.readonly` and `gmail.readonly` (the last part of each address above), only those not granted, joined by commas and URL-encoded. For example `?partial_scopes=contacts.readonly%2Cgmail.readonly`; decode, then split on `,`. The three identity scopes are never listed.
- You receive no code, state, connection ID or user ID. Recognise the user with your own session; its cookie must survive a top-level redirect from another site (`SameSite=Lax`, not `Strict`).
- Treat the return as a hint only: anyone can open that address. Call status to learn what happened, including after `error=failed`.
- Two cases do not return to you, because we cannot tell whose connect it was: a link already used, expired or altered, and too many returns from one network address. Check status the next time the user visits your connect page.
- The provider's own return to us (`/v1/connect/google/callback`) is handled by us. You never call it.

## Status

`GET /v1/connect/status`

```json
{ "connections": [ { "consent_id": "…", "provider": "google", "status": "connected", "scopes": ["…"],
  "granted_at": "…", "revoked_at": null, "last_synced_at": null, "source_app_id": "your-app-id" } ] }
```

`scopes` holds what Google reported as granted, as the full names above (not the short ones). If Google reports nothing, `scopes` holds what was asked for and the return has no `partial_scopes`, so neither is proof of what was granted. It lists only connections made through your app (an empty list if none). Treat only `connected` as connected; `status` can also be `pending`, `revoked`, `error` or `frozen`. `last_synced_at` stays `null` until the first read of the account has finished, so do not promise results yet. Keep `consent_id` for disconnecting.

## After a connect

**Being connected is immediate. The people are not.** The connection is recorded straight away; the people follow (see "How long to expect" below).

At first, expect this and treat it as normal:

- status says `connected`, and `last_synced_at` may still be `null`;
- the [graph read of who the user knows](reads.md) returns no people, or `404`.

**An empty list at this stage is not a failure.** Two separate jobs matter here. The mailbox sync looks for new mail about every 5 minutes (the service's default setting). The relationship pass, which turns mail into people, is scheduled about every 30 minutes, and a new pass does not start while the last is still running. So the first people can appear only after a relationship pass following the connect, and new people after later passes. There is no deadline; the measured times are below. `last_synced_at` being set does not by itself mean the list is ready.

**How long to expect.** Your first contacts appear within a minute or so; connections read from your mail start showing within an hour, sometimes up to half a day. Bringing in your full mailbox takes from a few hours to several days, depending on how much mail you have. These are measurements from 14 first Google-account connects, not a promise.

`last_synced_at` is set after the first contacts pass, so it does not mean the mailbox is fully loaded. Do not show it as finished.

### Who appears

Today that is people the user has exchanged mail with, and people who were in the user's meetings. A person can appear more than once, when they reached the user through more than one address or calendar.

- A mail contact is someone the user has exchanged mail with in both directions: at least one message from them to the user, and one from the user to them.
- Contacts judged to be automated senders are left out.
- A contact the network already knows through another app may be missing from this list for now.
- Links are between the user and each contact. Links between two contacts are not made.

An account whose mail only goes one way yields no mail contacts, however long you wait. So an empty list can be the final answer: say that no one is shown yet, and do not promise results.

Tell the user they are connected and that results are not ready yet. Check status and read again later (for example when they next open the page), not in a tight loop: both count toward your request limits.

## Disconnect

`POST /v1/connect/google/revoke` with `{"consent_id":"…"}` from status.

`200` always returns `provider`, `consent_id`, `status` (`revoked`), `revoked_at` and `help_url` (a path on the ConnectionFinder base address). `404` means the ID is missing or unknown, was not made through your app, belongs to someone else, or is already revoked; its body is `{"error":"Consent not found"}`.

A successful revoke ends the connection for your app.

**Warning: for now, that is all you can rely on.** Do not tell your user that anything has been deleted, or when it will be, or that the permission at Google has been removed. After disconnecting, read status and the graph again and show what they return.

## Refusals

Bodies are JSON with `error`, a message string. `code` is there only where the table names one; in the other cases the field is left out, not `null`, for example `{"error":"Unauthorized"}`.

| Status | `code` | Meaning |
|---|---|---|
| 401 | left out | App token missing, wrongly signed, wrong `iss` or `aud`, or expired |
| 403 | `person_required` | No `x-platform-person` header |
| 403 | `person_invalid` | Person token wrong, expired, for another app, or not a person |
| 403 | `person_mismatch` | The body names a different user than the person token |
| 403 | `outside_app_key_required` | App token not signed with your own key |
| 403 | `outside_app_forbidden` | A call not on this page, or a start that is not plain `read` |
| 400 | `return_to_not_allowed` | `return_to` missing, not an address, or not registered |
| 413 | `payload_too_large` | Body over 256 KB |
| 429 | `partner_rate_limited`, or left out | Over 120 requests a minute for your app, or 10 starts a minute for one user from one server; wait and retry |
| 500 | left out | Our fault: `{"error":"Internal server error"}`. Wait before trying again |

After a `500`: status is safe to repeat. A repeated start is safe too and gives a new link. After a `500` on revoke, read status before anything else. If it says `revoked`, the connection has ended for your app, but the call did not finish, and revoking again answers `404`: tell us. If it still says `connected`, try again.

=====  hub.md  =====

# Event Hub: send an act

To receive your own events back, or to see what events exist, read [Events](events.md).

`POST /v1/events/ingest` on the Event Hub base address (the base address comes with your key), with `Authorization: Bearer <app token>` (audience `event-hub`), `x-platform-person: <person_token>` and `Content-Type: application/json`. See [App keys](app-keys.md). An act is something the signed-in user did to a target. Keep text in your app.

```json
{
  "idempotency_key": "act-001",
  "event_type": "relationship.observed",
  "global_user_id": "<global_user_id from sign-in>",
  "source": "app",
  "observed_at": "2026-12-01T12:00:00Z",
  "consent_basis": "first_party",
  "visibility_scope": "user",
  "payload": {
    "rel_type": "ENGAGED",
    "from_id": "<actor_anchor_id from sign-in>",
    "from_type": "Anchor",
    "to_id": "your-target-id",
    "to_type": "Thing",
    "operation": "upsert",
    "properties": { "role": "liked", "acted_at": "2026-12-01T12:00:00Z" }
  },
  "schema_version": 1
}
```

## The envelope

- `idempotency_key` (1–256 characters): one per act. Reuse it, with the same body, when you retry. Uniqueness is scoped by app ID. Keys starting `outside_signup_` are reserved and refused. A duplicate returns `200` with the original `event_id`.
- `event_type`: `relationship.observed` (an act or an edge, this page) or `entity.observed` (a node of your own, see [Events](events.md)). No other.
- `global_user_id`: must equal the one in the person token.
- `source`: `app`. `consent_basis`: `first_party`. `visibility_scope`: `user` or `app`.
- `observed_at`: ISO time with a timezone.
- `schema_version`: send `1`. The hub accepts any whole number from 1 and keeps what you sent.
- Optional: `source_record_id`, and `vocab_version` (`MAJOR.MINOR.PATCH`; leave it out unless we ask for it).

## The payload

Only these seven fields are accepted.

- `rel_type`: any registered edge type except `KNOWS`, `IDENTIFIED_BY`, `POTENTIALLY_SAME_AS`, `SAME_AS` and `NOT_SAME_AS`; the list, with every registered role, is in [Edge types and roles](roles.md). An act is `ENGAGED` or `PARTICIPATED`. Only `ENGAGED` acts are [read back](reads.md) by the call in the first example.
- `from_id`: the `actor_anchor_id` sign-in returns for this user, with `from_type` `Anchor`. Do not build one yourself. The hub also accepts `from_type` `Person` with `per_` followed by your user's `global_user_id`; use the `Anchor` form. An app may act only as the signed-in user.
- `to_type`: `Organization`, `Place`, `Thing` or `Event` (`Person` only for the user themselves). A `Concept` target is refused today (`concept relationship.observed rejected: app '<your app id>' cannot mint Concept (door D3 is closed)`).
- `to_id`: your stable ID for the target, in the form agreed at registration. No leading or trailing spaces; it must not start with `per_`, `gul_` or `anchor_`, and may not name another person.
- An ID belongs to one item, and its kind never changes. Never send an existing `to_id` with a different `to_type`, and never reuse another app's IDs. Make new IDs for your own test items.
- `operation`: `upsert`.
- `properties`: on `ENGAGED` and `PARTICIPATED`, `role` and `acted_at` are required. `role` is a word from the platform's role registry ([every registered word](roles.md)); `liked` is registered on `ENGAGED`. An unregistered role is stored as sent and flagged, so do not invent an alias. `revokes_acted_at`, `valid_to`, `query_id`, `query_text_hash` must be text and `rank`, `slate_size`, `prior_score` numbers. Any other key is a free property you choose; the rules for them are in [Events](events.md).

## The answer

`200` returns `{ "accepted": true, "event_id": "…", "received_at": "…" }`. It means the hub stored the act. It appears in the graph a short while later; see [Graph reads](reads.md).

`400` invalid envelope or payload (the message names the field; a missing person token is also a `400`). `401` authentication failed, including an expired or wrong person token. `403` access denied. `413` body too large. `429` rate limited. `500` server error: retry with the same `idempotency_key`. Error bodies are `{"error":{"code":"…","message":"…"}}`, often with `request_id` inside `error`; do not rely on it being there.

=====  events.md  =====

# Events: what you can send, and how to receive your own back

Two directions, both plain HTTP on the Event Hub base address (it comes with your key). Every call carries `Authorization: Bearer <app token>` with audience `event-hub`; see [App keys](app-keys.md).

- **Send:** one kind of event, an act by a signed-in user. See [Event Hub](hub.md) for the call and [Edge types and roles](roles.md) for every word you may put in `properties.role`.
- **Receive:** subscribe, and the hub posts your own app's events to your server. Below.

## What events exist, and what you may send

Read the list yourself: `GET /v1/catalog/events` answers `{"events":[…]}`, each with `event_type`, `status`, `subscription_policy` and, when the policy is `allowlisted`, `consumers_allowed`. `GET /v1/catalog/events/<event_type>` answers one. You can only read the catalog; a write is refused with `403 partner_forbidden`.

You may **send** two event types. Anything else is refused with `400` (`event_type: outside apps may only send relationship.observed or entity.observed`).

- `relationship.observed`: what the signed-in person did, or an edge from them to something. The call is in [Event Hub](hub.md); the edge types and every registered role are in [Edge types and roles](roles.md). The edge always starts from the signed-in person, and `to_id` never names another person.
- `entity.observed`: a node of your own, with properties you choose. Below.

## Make a node

```json
{
  "idempotency_key": "node-001",
  "event_type": "entity.observed",
  "global_user_id": "<global_user_id from sign-in>",
  "source": "app",
  "observed_at": "2026-12-07T12:00:00Z",
  "consent_basis": "first_party",
  "visibility_scope": "user",
  "payload": {
    "entity_type": "Thing",
    "entity_id": "<your app id>:your-local-id",
    "operation": "upsert",
    "properties": { "name": "Corner Bakery", "rating": 4.5, "open": true, "tags": ["bread", "coffee"] }
  },
  "schema_version": 1
}
```

Sent to `POST /v1/events/ingest` like an act (same headers, same envelope as [Event Hub](hub.md)); `200` returns `{ "accepted": true, "event_id": "…", "received_at": "…" }`. Exactly four payload fields are accepted:

- `entity_type`: `Organization`, `Place`, `Thing` or `Event`. Never `Person`. `Concept` is refused today (`concept entity.observed rejected: app '<your app id>' cannot mint Concept (door D3 is closed)`).
- `entity_id`: must start with your app id and a colon (`<your app id>:`), followed by something. That is how a property can only be written onto your own nodes: an edge may point at any existing node that is not a person, but only ids that begin with your own app id can be made here.
- `operation`: `upsert`.
- `properties`: free; the rules are next.

## Properties you choose

On a node, and on an edge (beside the typed fields in [Event Hub](hub.md)):

- A value is text of at most 2,000 characters, a finite number, `true` or `false`, or an array of at most 100 of one of those kinds (all text, all numbers or all booleans). No nested objects, no `null`.
- At most 50 keys.
- You cannot send these keys, which the platform sets itself: `owner_email`, `contact_email`, `person_a_email`, `person_b_email`, `likely_name`, `owner_user_id`, `app_id`, `tenant_id`, `consent_basis`, `visibility_scope`, `evidence_event_ids`, `source_systems`, `observed_at`, `valid_from`, `valid_to`, `updated_at`, `last_observed_at`, `evidence_observations`, `relationship_key`, `id`, `type`, `global_user_id`. Nor any key starting `qd_`, `qv_` or `plane_`.

Keep text in your app: send what you want the graph to hold, not private content.

## What the hub answers when it refuses

Always `400 {"error":{"code":"invalid_request","message":"…"}}`. The message, exactly:

| You sent | message |
|---|---|
| any other event type | `event_type: outside apps may only send relationship.observed or entity.observed` |
| a node, `entity_type` `Person` or anything not in the list | `payload.entity_type: outside apps may make Organization, Place, Thing or Event nodes` |
| a node, `Concept` | `concept entity.observed rejected: app '<your app id>' cannot mint Concept (door D3 is closed)` |
| `entity_id` without `<your app id>:` or with nothing after it | `payload.entity_id: an outside app's node ids begin with <your app id>:` |
| `operation` other than `upsert` | `payload.operation: outside apps may only send upsert` |
| a payload field not listed | `payload.<field>: not a field outside apps may send` |
| a reserved key or a `qd_`, `qv_`, `plane_` key | `payload.properties.<key>: the platform's own key; an app may not send it` |
| more than 50 keys | `payload.properties: at most 50 keys` |
| text over 2,000 characters | `payload.properties.<key>: text longer than 2000 characters` |
| an array over 100 items | `payload.properties.<key>: at most 100 items` |
| a mixed array | `payload.properties.<key>: an array must hold only strings, only numbers or only booleans (strings up to 2000 characters)` |
| an object, `null` or anything else | `payload.properties.<key>: must be text, a finite number, true/false, or an array of one of those` |
| `properties` not an object | `payload.properties: must be an object` |
| an edge type outside the list in [Edge types and roles](roles.md) | `payload.rel_type: not an edge type outside apps may send` |
| an edge whose target names a person | `payload.to_id: outside apps may name no person but the signed-in one` |
| an `ENGAGED` or `PARTICIPATED` edge without `role` and `acted_at` | `payload.properties: outside apps must send the act's role and time` |
| an edge target of kind `Concept` | `concept relationship.observed rejected: app '<your app id>' cannot mint Concept (door D3 is closed)` |

## Reading it back

What you send shows in [reads](reads.md) within about a minute.

You may **subscribe** only to an event type whose `consumers_allowed` lists your app id. We add it for you when your subscription is approved (next section).

## Subscribe

You receive **only events your own app sent**, whatever the event type's visibility. Events from other apps, and the platform's own sign-up events, are never delivered to you, even if you ask for them. A subscription that asks only for other apps' events receives nothing.

```
POST /v1/subscriptions
Content-Type: application/json

{
  "name": "my app's acts",
  "filters": { "event_types": ["relationship.observed"] },
  "delivery": {
    "webhook_url": "https://your-app.example/hub-webhook",
    "webhook_secret": "<at least 32 characters, random, yours>"
  }
}
```

- `201` returns the subscription: `_id` (`sub_…`), `status` (`active`), `approval_status` and your `delivery` settings. Keep the `_id`.
- **`approval_status` starts as `pending`: nothing is delivered until we approve it.** We approve it by hand; we tell you on your issue. Until then replay (below) is also the way to read what you sent.
- `webhook_url` must be `https`, and must not resolve to a private or loopback address. `webhook_secret` is yours; the hub signs every delivery with it. Optional: `delivery.timeout_ms`, `delivery.max_batch_size`, and `status` (`active` or `paused`).
- `403` on create means your app id is not yet on that event type's `consumers_allowed`; `404` the event type is not in the catalog; `409` it is not published; `400` the body (the message names the field).
- `GET /v1/subscriptions` lists yours. `GET /v1/subscriptions/<id>` reads one. `PATCH /v1/subscriptions/<id>` changes the same fields. `DELETE /v1/subscriptions/<id>` answers `204`. `GET /v1/subscriptions/<id>/lag` answers `events_behind` and `lag_seconds`.

## Receive the webhook

The hub makes `POST <webhook_url>` with `Content-Type: application/json` and these headers:

| Header | Value |
|---|---|
| `x-event-hub-subscription-id` | your subscription `_id` |
| `x-event-hub-delivery-id` | one id per delivery |
| `x-event-hub-attempt` | `0` on the first try, then counting up |
| `x-event-hub-timestamp` | Unix seconds when the hub signed it |
| `x-event-hub-signature` | `sha256=` followed by the hex signature |

The body:

```json
{
  "subscription_id": "sub_…",
  "delivery_id": "…",
  "events": [ { "_id": "evt_…", "event_type": "relationship.observed", "app_id": "<your app id>", "idempotency_key": "…", "received_at": "…", "payload": { } } ],
  "cursor": { "last_event_id": "evt_…", "last_event_received_at": "…" },
  "generated_at": "…"
}
```

**Verify the signature on the raw body, before you parse it.** The signature is the hex HMAC-SHA256, keyed with your `webhook_secret`, of the string `<timestamp>.<raw body>`:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verify(secret, signatureHeader, timestampHeader, rawBody /* string or Buffer, not parsed */) {
  const expected = createHmac('sha256', secret).update(`${timestampHeader}.${rawBody.toString('utf8')}`).digest('hex');
  const given = signatureHeader.startsWith('sha256=') ? signatureHeader.slice(7) : signatureHeader;
  return given.length === expected.length && timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(expected, 'hex'));
}
```

Refuse the request (`401`) when it returns false. We also suggest refusing a `x-event-hub-timestamp` more than a few minutes old, which stops a captured delivery being sent again.

Answer with any `2xx` once you have stored the events. Any other answer, or no answer within `timeout_ms` (5 seconds unless you set it), counts as a failed attempt and the hub tries again, up to its attempt limit. Events can therefore arrive more than once, and a batch can hold several events: dedupe on the event `_id`.

## Replay: read what you may have missed

`GET /v1/subscriptions/<id>/replay` answers `{"events":[…],"next_cursor":{"last_event_id":…,"last_event_received_at":…},"has_more":true|false}`. Your own app's events only, oldest first.

Query: `limit` (1 to 500, default 100). It is a target, not a ceiling: an answer can hold more events than `limit` (a whole page of at least 50), so never rely on the count; always continue from `next_cursor`. To continue, pass the previous answer's `next_cursor` as `after_event_id` and `after_received_at`; to start from the beginning leave both out. Repeat while `has_more` is `true`. Store the last `next_cursor` on your side, so a restart carries on where it stopped.

## Words that are not registered

A role that is not in [Edge types and roles](roles.md) is **accepted and stored exactly as you sent it, and flagged**. It is not refused, renamed or prefixed. The flag is visible to the platform, not to your app: you will not see it in any answer, so check your words against the list before you send.

=====  reads.md  =====

# Graph reads

`GET /v1/neighborhood` on the graph base address (the base address comes with your key), with `Authorization: Bearer <app token>` (audience `platform`) and `x-platform-person: <person_token>` ([App keys](app-keys.md)). It reads around the signed-in user only.

## Read what the user did

`GET /v1/neighborhood?types=ENGAGED`

Returns the user's `ENGAGED` edges and the entities at their other end. An act you [sent](hub.md) as `ENGAGED` comes back like this (`…` stands for a value):

```json
{
  "center": { "id": "…", "type": "Person" },
  "nodes": [ { "id": "your-target-id", "type": "Thing", "label": "…", "score": 1, "humanity": "unknown", "email": null } ],
  "edges": [ { "from": "…", "to": "your-target-id", "type": "ENGAGED", "role": "liked", "app_id": "your-app-id",
               "weight": 1, "confidence": 1, "evidence_refs": [] } ]
}
```

The node's `id` is the `to_id` you sent, and `from` is `center.id`. You sent `from_id` as the user's `actor_anchor_id`; this read follows that anchor back to the user, so the anchor ID does not appear in the answer. A node may also carry `properties`. This read is how you check that an act arrived; the hub has no read-back call. An act sent as `PARTICIPATED` from the user's anchor is stored, but this read does not return it, so send `ENGAGED` if you need to read it back.

Edge direction in this answer follows the read, not the stored relationship: `to` is always the ID of a node in `nodes`, and at `depth=1` `from` is always `center.id`. At `depth=2`, a second-step edge's `from` is the first-step node. Do not infer who did what to whom from `from` and `to`, for any type, `ENGAGED` included. Find your own act by `to` (your `to_id`), `role` and `app_id`.

A user the graph does not hold yet answers `404`. A new user appears a short while after their first act is stored (about half a minute when last measured); wait and read again.

## Who the user knows

`GET /v1/neighborhood?types=person&order=recent&limit=50`

People appear here after the user has [connected their account](connect.md) and it has been read. That is not instant and there is no deadline: see [After a connect](connect.md) for the measured times. Until people appear, expect an empty list or `404`; neither means something failed. Today the list holds people the user has exchanged mail with, and people who were in the user's meetings; each row says which in `last_interaction_via`. New mail is synced about every 5 minutes, but people are worked out by a separate pass about every 30 minutes, and a mail contact needs mail in both directions, so the list can stay empty. A person can appear more than once, when they reached the user through more than one address or calendar. A contact the network already knows through another app may be missing from this list for now. See [After a connect](connect.md).

```json
{
  "center": { "id": "…", "type": "Person" },
  "nodes": [ { "id": "…", "type": "Person", "label": "…", "email": null,
               "last_interaction_at": "2026-12-01T12:00:00.000Z", "last_interaction_via": "email" } ],
  "edges": [ { "from": "…", "to": "…", "type": "KNOWS", "weight": 0.4, "evidence_refs": [] } ]
}
```

The reason to show for each person:

- `last_interaction_at` and `last_interaction_via`: when the user last exchanged mail with them, and how. `last_interaction_via` is `email` or `meeting`, or absent.
- `weight` on the `KNOWS` or `AFFILIATED` edge between `center.id` and that person: the platform's strength figure. Show it as returned; its scale is not part of this contract. A person known only through a meeting (`last_interaction_via` is `meeting`) comes with no `KNOWS` or `AFFILIATED` edge, so no `weight`: that is not a missing figure, meetings carry no strength. The trial app says "Met in a meeting; meetings carry no strength." for them, and "No strength given." only for anyone else without a `weight`.

Any of these can be absent; say so instead of filling one in. People come most recent first. Email addresses are never returned: `email` is always `null`, and a person with no name has their ID as `label`.

## Parameters

All optional: `depth` (1–2, default 1), `limit` (1–200), `types` (comma-separated entity or relationship types), `order` (`strength` or `recent`), `since_days` (1–365, only with `order=recent`), `center_person_id` (only the user's own ID is accepted). `order=recent` requires depth 1, and `since_days` without `order=recent` is a `400`. There is no paging: `limit` is the most you get in one answer.

## Refusals

Bodies are `{"error":{"code":"…","message":"…","request_id":"…"}}`; `request_id` may be left out.

| Status | `error.code` | Meaning |
|---|---|---|
| 400 | `invalid_request` | A parameter is not valid |
| 401 | `person_required` | The person token is missing, wrong or expired |
| 401 | other | The app token was not accepted |
| 403 | `route_closed_to_app` | Not a read open to your app |
| 403 | `other_person_refused` | The request names someone other than the signed-in user |
| 403 | `app_blocked` | We have switched your app off |
| 404 | `not_found` | The graph does not hold this user yet |
| 429 | `rate_limited` | More than 120 requests in a minute for your app; honour `Retry-After` |
| 500 | `internal_error` | Our fault. A read is safe to repeat after a short wait |
| 503 | `app_controls_unavailable`, `partner_limit_unavailable` | Try again shortly |

=====  cards.md  =====

# Link a card (not yet open)

**Not open to outside apps yet.** This page describes the call as it is built, so you can plan for it. Do not build against it or expect it to answer for your app today.

Send the user to a page we host, where they link a card. It is a redirect, like [connecting an account](connect.md); the call comes from your server.

`POST /sessions` on the card-linking base address (it comes with your key), with `Authorization: Bearer <app token>` (audience from your key, see [App keys](app-keys.md)), `x-platform-person: <person_token>` ([sign-in](sign-in.md)) and `Content-Type: application/json`:

```json
{ "state": "your-own-random-value" }
```

`200` returns `url`, an `https://` address. Send the user's browser to it. If `url` is missing or is not `https://`, do not redirect.

The user comes back to your app with `state` added. Check that it is the value you sent. Only the brand name and category are kept; see [Data rules](data.md).

Not covered here: refusal codes and the card-linking base address's own limits, which this page has not measured. Confirming each brand, disconnecting a card and the brands read are in [Coming](coming.md).

=====  components.md  =====

# Components

The shared pieces with a path for an outside app. You do not install them: you reach the platform through the HTTP calls in these pages and through pages we host.

| Package | Version | What it does | For your app |
| --- | --- | --- | --- |
| @platform/auth | 2.2.0 | Sign-in and session management. | HTTP call from your server ([sign-in](sign-in.md)) |
| @platform/auth-ui | 2.0.5 | Themed sign-in screens for the auth package. | HTTP call from your server ([sign-in](sign-in.md)) |
| @platform/connect | 1.1.2 | Client library for connecting a user's accounts, with React hooks. | HTTP calls ([ConnectionFinder](connect.md)) |
| @platform/consent-ui | 0.4.0 | A themed widget for choosing what identity information to share. | Consent screen hosted by us, not open to outside apps yet ([Coming](coming.md)) |
| @platform/event-schemas | 0.5.0 | Runtime-validated schemas for the events sent to the Event Hub. | HTTP calls ([Event Hub](hub.md)) |
| @platform/hub-client | 6.2.0 | Typed client for sending events to the Event Hub and verifying incoming webhooks. | HTTP calls ([Event Hub](hub.md)) |
| @platform/sdk | 5.15.0 | Typed client for the Serendipity Network graph API. | HTTP read ([Graph reads](reads.md)) |

=====  coming.md  =====

# Coming

**Not yet open.** There are no calls for these yet, except where a page says it describes a built call.

- Card linking, as a shared component: link a card, confirm each brand, disconnect. Only the brand name and category are kept. The call is described in [Link a card](cards.md), which is not open to outside apps yet.
- A brands read, limited to your app's own users who linked a card in your app.
- A consent screen where a user chooses what to share. It is hosted by us: you send the user to it.
- A read of how the user is connected to a named person.
- A page we host for signing a user in.

=====  roles.md  =====

# Edge types and roles

<!-- Generated by tools/gen-roles.mjs from the platform role registry. Do not edit by hand: run the script again. -->

59 roles are registered, each on exactly one edge type. A role is one exact word.

## What an outside app may send

The hub accepts a `relationship.observed` event on these 8 edge types: `ASSOCIATED`, `PARTICIPATED`, `LOCATED`, `ENGAGED`, `REFERRED`, `BELONGS_TO`, `DESCENDED_FROM`, `LINKED_TO`. Any other edge type is refused with `400`. Send the role in `properties.role`; see [Event Hub](hub.md). Only `ENGAGED` and `PARTICIPATED` require `role` and `acted_at`.

### `ASSOCIATED`

`member`, `founder`, `funder`, `creator`, `sponsor`, `works_at`, `performs_as`, `owner`, `account_of`, `held_by`, `took_up`, `operates`, `customer`, `student`, `works_on`, `receives_mail_from`, `subscriber`, `genre`, `presenter`, `influenced_by`, `referred_to`

Accepted spellings that mean a registered role (stored as sent, never renamed): `funded` means `funder`, `sponsored` means `sponsor`.

### `PARTICIPATED`

`attended`, `organized`, `performed`

Accepted spellings that mean a registered role (stored as sent, never renamed): `performer` means `performed`, `headliner` means `performed`, `opener` means `performed`, `organizer` means `organized`.

### `LOCATED`

`held_at`, `located_in`, `near`

### `ENGAGED`

`liked`, `disliked`, `dismissed`, `clicked`, `viewed`, `saved`, `planned`, `posted`, `shared`, `commented`, `purchased`, `prayed`, `selected`, `deferred`, `searched`, `helpful`, `claimed`, `closed_sale`, `felt`, `filled`, `delivered`, `revoked`, `booked`, `interested`

### `REFERRED`

`referral`

### `BELONGS_TO`

`part_of`

### `DESCENDED_FROM`

`child_of`, `spun_out_of`, `split_from`, `founded_from`, `forked_from`

### `LINKED_TO`

`mentioned`

## Edge types the hub withholds from an outside app

`KNOWS`, `IDENTIFIED_BY`, `POTENTIALLY_SAME_AS`, `SAME_AS`, `NOT_SAME_AS`: refused with `400` (`payload.rel_type: not an edge type outside apps may send`). They say who someone is or who knows whom, never what an app did.

## A word that is not here

An unregistered word is stored exactly as you sent it and flagged for us to review. It is not refused, not renamed and not given a prefix. A registered word sent on the wrong edge type is also stored and flagged. Do not invent a second word for a meaning that already has one above. The flag is on our side: you do not read it back.

=====  search.md  =====

# Search

`POST /v1/search/vector` on the graph base address (the base address comes with your key), with `Authorization: Bearer <app token>` (audience `platform`, [App keys](app-keys.md)).

## Who may call it

Your app token alone. No person is needed and no `x-platform-person` header: with no person, the search reads the **public graph only** — public records and the public items enrichment brought in. Nobody's own network, contacts or private items are in the answer.

## Request

```json
{ "query": "food pantry", "limit": 10,
  "near": { "zip": "00000", "radius_km": 25 } }
```

- `query` (required): the words to search for, up to 200 characters. Plain text, matched on meaning and on names; never a query language.
- `limit`: 1 to 20, default 10.
- `near`: optional. Put what is around a point first. Exactly one of `zip` (a US ZIP code), `place_id` (the ID of a place the graph holds), or `lat` and `lng` together — always with `radius_km`, above 0 and up to 200.

## What comes back

```json
{ "results": [
    { "lens": "vector", "scope": "public", "id": "org_000000", "type": "Organization",
      "label": "Example Pantry", "kind": "food_pantry", "score": 0.82,
      "properties": { "name": "Example Pantry", "summary": "…", "source_url": "https://example.org" },
      "via": null, "path": null } ],
  "next_cursor": null }
```

Every field of a result:

- `lens`: `vector` when the meaning matched, `keyword` when the name matched.
- `scope`: always `public` on a call with no person.
- `id`: the item's ID.
- `type`: `Organization`, `Place`, `Thing`, `Event`, `Concept` or `Person`.
- `label`: a name for the item.
- `kind`: its own sub-kind, or `null`.
- `score`: how close the match is — similarity from 0 to 1 for a `vector` match, 1 divided by its rank for a `keyword` match.
- `properties`: the item's own public values, only the ones it holds: `name`, `display_name`, `short_title`, `summary`, `description`, `aliases`, `context`, `kind`, `date`, `starts_at`, `source_url`, `image_url`, `image_source_url`, and `data_license` and `data_sources` where a licence requires attribution.
- `via`: always `null` on a call with no person.
- `path`: always `null`.

`next_cursor` carries a value when more matches were found than your `limit`, and is `null` when there were no more. This call is not paged.

## Refusals

Bodies are `{"error":{"code":"…","message":"…"}}`.

| Status | `error.code` | Meaning |
|---|---|---|
| 400 | `invalid_request` | The body is not valid; the message names what is wrong |
| 400 | `unknown_zip` | `near.zip` is not a ZIP code the lookup holds |
| 400 | `place_has_no_coordinates` | `near.place_id` names a place with no coordinates |
| 401 | | The app token was not accepted |
| 403 | `route_closed_to_app` | This search is not open to your app |
| 404 | `not_found` | `near.place_id` names a place the graph does not hold or may not show |
| 503 | `embeddings_unavailable` | The meaning index is not available right now; try again shortly |

=====  data.md  =====

# Data rules

- What a user brings to your app stays in that app unless the user picks otherwise.
- Brands, or anything else read from mail, are never used to rank products or ads.
- Text stays in your app. Acts carry IDs and roles.

=====  operations.md  =====

# Every call open to an outside app

Generated from the API descriptions in this folder (`openapi.json` holds them as one document). A call that is not in this table is not open to you.

| Service | Method | Path | What it does | Status |
|---|---|---|---|---|
| Event Hub | POST | `/v1/events/ingest` | Records one thing the signed-in person did, or one node your app owns, in the event hub, so it can be read back from the graph. Send the same idempotency_key again to retry safely. | open |
| Event Hub | GET | `/v1/catalog/events` | Lists the event types the platform knows, so you can see what you may send and what you may subscribe to. | open |
| Event Hub | GET | `/v1/catalog/events/{eventType}` | Reads one event type's entry from the catalog. | open |
| Event Hub | POST | `/v1/subscriptions` | Asks the hub to deliver your own app's events to a web address of yours, signed. A new subscription is pending until a platform administrator approves it by hand. | open |
| Event Hub | GET | `/v1/subscriptions` | Lists your app's subscriptions and whether each is approved. | open |
| Event Hub | GET | `/v1/subscriptions/{id}` | Reads one of your subscriptions. | open |
| Event Hub | PATCH | `/v1/subscriptions/{id}` | Changes one of your subscriptions; any field may be left out. | open |
| Event Hub | DELETE | `/v1/subscriptions/{id}` | Deletes one of your subscriptions. | open |
| Event Hub | GET | `/v1/subscriptions/{id}/replay` | Reads back the events your app sent, oldest first, so you can recover anything a webhook missed. | open |
| Event Hub | GET | `/v1/subscriptions/{id}/lag` | Shows how far behind delivery is for one subscription. | open |
| ConnectionFinder | POST | `/v1/connect/{provider}/start` | Starts connecting one of the person's mail accounts: it answers with a redirect_url to send the person's browser to, and they come back to your return_to address when they have decided. | open |
| ConnectionFinder | GET | `/v1/connect/{provider}/callback` | The address the provider sends the person's browser back to after they decide; it finishes the connection. You do not call it yourself. | open |
| ConnectionFinder | GET | `/v1/connect/status` | Tells you whether this person has connected an account to your app, and whether its first read has finished. | open |
| ConnectionFinder | POST | `/v1/connect/{provider}/revoke` | Ends one of this person's connections, named by its consent_id. | open |
| Graph reads | GET | `/v1/neighborhood` | Reads back what this person did in your app: the edges your app wrote for them. | open |
| Graph reads | GET | `/v1/app-people/co-members` | Lists the people who share a group with this person in your app. Each is an opaque handle for your app only, never a platform id, anchor or email. | open |
| Graph reads | POST | `/v1/app-people/group-members` | Lists the members of one group of your app, each as an opaque handle for your app only. The person must be a member of that group. | open |
| Graph reads | GET | `/v1/app-people/me` | Reads this person's handle in your app: the opaque id your app uses for them in people lists. | open |
| Graph reads | POST | `/v1/search/mine` | Searches what this person did in your app and answers only their own items. | open |
| Graph reads | POST | `/v1/people/connected` | Asks how this person is connected to someone you name. Each answer is an opaque handle for your app only, never a platform id, anchor, name or email. It answers only from what people have chosen to share with your app, so the list can be empty. | not-yet-open |
| Graph reads | POST | `/v1/search/vector` | Searches the public graph for what your words mean and what they name, and answers the matches. Your app token alone is enough: no person is needed, and the answer holds public records only. | open |
| Sign-in | POST | `/v1/outside/vouch` | Your server vouches for a user it signed in | open |
| Sign-in | GET | `/v1/outside/sign-in` | Hosted sign-in page; send the user's browser here | open |
| Sign-in | POST | `/v1/outside/token` | Exchange the sign-in code, from your server | open |
| Sign-in | GET | `/v1/outside/keys` | Public key that signs person_token | open |
| Sign-in | GET | `/v1/outside/consent` | Opens the page where a person chooses what to share with your app. After they save or cancel, the browser goes to return_to with code and state added. Your server then reads the choice with the consent result call. | not-yet-open |
| Sign-in | POST | `/v1/outside/consent/result` | Send the one-time code the consent redirect carried. It can be read once and expires after two minutes. Call it from your server, never the browser. | not-yet-open |
