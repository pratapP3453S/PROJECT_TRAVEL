# Agency API Reference

Endpoints in the **Agency Module**. For global API standards (response envelope,
idempotency, error codes), see the [Root API Guide](../../../../docs/API.md).

> **Diagnostic envelope.** Every JSON response — success and error — ships with
> `request`, `timing`, `server` fields alongside `data` / `error`. The examples
> below show only agency-specific keys.

---

## 1. Create Agency

Creates the current user's agency profile. Requires `role = AGENCY`.

**Endpoint:** `POST /agencies`

### Headers
| Header | Required | Description |
|---|---|---|
| `Authorization` | **Yes** | `Bearer <access_token>` |
| `Idempotency-Key` | Recommended | UUID; prevents duplicate creation on retries (24 h window). |

### Request body
```json
{
  "name": "Himalayan Trails Co.",
  "slug": "himalayan-trails-co",
  "description": "Curated Himalayan treks since 2014.",
  "logo": "https://cdn.example.com/agency/logo.webp",
  "coverImage": "https://cdn.example.com/agency/cover.webp",
  "website": "https://himalayantrails.in",
  "contactEmail": "contact@himalayantrails.in",
  "contactPhone": "+919999999999",
  "address": "Mall Road",
  "city": "Manali",
  "state": "Himachal Pradesh",
  "country": "India"
}
```
- `slug` is optional — when omitted, the server derives it from `name` via
  the active `ISlugGenerator` (lower-case + ASCII fold + hyphenate, with
  numeric collision suffix).

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Agency profile created successfully.",
  "data": {
    "id": "8a8c1f74-3b4a-4ed0-91f8-2a1c1c1c4a99",
    "ownerId": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Himalayan Trails Co.",
    "slug": "himalayan-trails-co",
    "status": "PENDING_VERIFICATION",
    "ratingAverage": 0,
    "ratingCount": 0,
    "createdAt": "2026-05-10T22:41:03.182Z"
  }
}
```

**Common errors**
- `409 ERR_AGENCY_ALREADY_EXISTS` — owner already has an agency
- `409 ERR_AGENCY_SLUG_TAKEN` — explicit slug not free, or generator exhausted retries
- `403 ERR_INSUFFICIENT_PERMISSIONS` — caller's role is not AGENCY
- `422 ERR_VALIDATION_FAILED` — DTO constraints failed

---

## 2. Get My Agency

`GET /agencies/me`  (role: `AGENCY`)

Resolves the agency owned by the caller. Used by the agency dashboard.

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Agency retrieved successfully.",
  "data": { "id": "…", "slug": "…", "status": "VERIFIED", "…": "…" }
}
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND` — caller has not yet onboarded an agency

---

## 3. List Agencies

`GET /agencies`  (public)

Public directory. Filters to `status = VERIFIED` regardless of query params.

### Query parameters
| Param | Type | Description |
|---|---|---|
| `page` | int ≥ 1 | Page index (default 1) |
| `limit` | int 1–100 | Items per page (default 10) |
| `search` | string | Case-insensitive match on name / slug / city |
| `sortBy` | string | Field to sort by (default `createdAt`) |
| `sortOrder` | `asc` \| `desc` | Default `desc` |

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Agencies retrieved successfully.",
  "data": [ /* PublicAgency[] */ ],
  "meta": { "total": 42, "page": 1, "limit": 10, "totalPages": 5, "hasNextPage": true, "hasPreviousPage": false }
}
```

---

## 4. Get Agency by Slug

`GET /agencies/slug/:slug`  (public)

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicAgency */ } }
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND`

---

## 5. Get Agency by Id

`GET /agencies/:id`  (public)

Same shape as #4. Use this when navigating from a relation that already
has the id; prefer slug routes for SEO-facing surfaces.

---

## 6. Update Agency

`PATCH /agencies/:id`  (role: `AGENCY` — owner only)

### Request body
Any subset of the create body **except `slug`** (immutable post-creation).

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "message": "Agency profile updated successfully.", "data": { /* PublicAgency */ } }
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED` — caller does not own this agency

---

## 7. Set Agency Status

`PATCH /agencies/:id/status`  (role: `ADMIN | SUPER_ADMIN`)

Whether the transition is allowed depends on the active
`IAgencyVerificationPolicy`. With the default `manual` policy:

| from \ to | PENDING | VERIFIED | REJECTED | SUSPENDED |
|---|---|---|---|---|
| PENDING_VERIFICATION | — | ✔ | ✔ | — |
| VERIFIED | — | — | — | ✔ |
| REJECTED | ✔ | — | — | — |
| SUSPENDED | — | ✔ | — | — |

### Request body
```json
{ "status": "VERIFIED" }
```

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicAgency with new status */ } }
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND`
- `409 ERR_BOOKING_INVALID_STATUS_TRANSITION` *(reused error key — generic transition guard)*
- `403 ERR_INSUFFICIENT_PERMISSIONS`

---

## 8. Soft-Delete Agency

`DELETE /agencies/:id`  (role: `ADMIN | SUPER_ADMIN`)

Sets `deletedAt`. The agency disappears from every read but the row is retained
for audit. Owned packages remain in the DB but become unreachable through
the agency directory.

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": null }
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND`
- `403 ERR_INSUFFICIENT_PERMISSIONS`
