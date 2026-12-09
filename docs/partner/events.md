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
