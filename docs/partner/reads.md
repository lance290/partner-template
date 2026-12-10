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

An outside app is not given the people read from a user's connected Google account: see [ConnectionFinder](connect.md). What you can ask:

- `GET /v1/app-people/co-members`: the people who share a group with this person in your app, as handles valid in your app only.
- `POST /v1/people/connected`: how this person is connected to someone you name, answered only from what people have chosen to share with your app, so the list can be empty.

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
