# ConnectionFinder: connect a user's Google account

**What your app gets from a connected Google account: nothing drawn from it.** No contacts, no meetings, no strengths and no one the user knows from their mail or calendar, now or later. That network stays the user's, in GoDo's own apps. Your app gets what its own users do through your app, and public data.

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

Being connected is immediate: status says `connected`. The mailbox is then read for the user's own use in GoDo's apps; `last_synced_at` is set after the first pass. Nothing from it appears in any answer your app gets, so do not show a waiting state or promise people.

Tell the user, before they connect, what it does: it builds their network in GoDo's apps, and your app is not given any of it.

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
