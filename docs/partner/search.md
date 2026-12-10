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
