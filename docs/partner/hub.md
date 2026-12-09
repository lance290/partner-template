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
