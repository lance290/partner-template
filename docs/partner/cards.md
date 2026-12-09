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
