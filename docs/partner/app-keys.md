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
