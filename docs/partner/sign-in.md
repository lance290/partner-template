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
