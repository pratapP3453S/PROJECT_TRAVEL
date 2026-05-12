# Package API Reference

Endpoints in the **Package Module**. For global API standards (response
envelope, idempotency, error codes) see the [Root API Guide](../../../../docs/API.md).

> Examples below omit the standard `request` / `timing` / `server` envelope
> fields for brevity. `price` is serialised as a string to preserve decimal
> precision — never coerce to JS `number` on the client.

---

## 1. Create Package

`POST /packages`  (role: `AGENCY`)

### Headers
| Header | Required |
|---|---|
| `Authorization` | **Yes** (`Bearer <token>`) |
| `Idempotency-Key` | Recommended (UUID) |

### Request body
```json
{
  "title": "Mumbai Darshan – 3 Day City Tour",
  "slug": "mumbai-darshan-3d",
  "summary": "Three days, every iconic Mumbai stop.",
  "description": "Day 1: Gateway of India, Marine Drive…",
  "price": 8499,
  "durationDays": 3,
  "destinations": ["Mumbai", "Lonavala"],
  "images": ["https://cdn.example.com/pkg/mumbai-1.webp"],
  "inclusions": ["Hotel", "Breakfast", "Local transport"],
  "exclusions": ["Flights", "Personal expenses"],
  "maxGroupSize": 12,
  "status": "DRAFT"
}
```
- `slug` is optional — derived from `title` when omitted.
- `status` defaults to `DRAFT` (publish via PATCH).

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Package created successfully.",
  "data": {
    "id": "pkg-uuid",
    "agencyId": "agency-uuid",
    "title": "Mumbai Darshan – 3 Day City Tour",
    "slug": "mumbai-darshan-3d",
    "price": "8499",
    "durationDays": 3,
    "destinations": ["Mumbai", "Lonavala"],
    "images": ["…"],
    "status": "DRAFT",
    "ratingAverage": 0,
    "ratingCount": 0,
    "bookingCount": 0,
    "createdAt": "2026-05-10T22:41:03.182Z"
  }
}
```

**Common errors**
- `404 ERR_AGENCY_NOT_FOUND` — caller has not yet onboarded an agency
- `403 ERR_AGENCY_NOT_VERIFIED` — publish policy rejected
- `409 ERR_PACKAGE_SLUG_TAKEN`
- `403 ERR_INSUFFICIENT_PERMISSIONS` — caller's role is not AGENCY
- `422 ERR_VALIDATION_FAILED`

---

## 2. Browse Packages

`GET /packages`  (public)

Defaults to `status = PUBLISHED`. Pass `status=DRAFT` only from the agency
dashboard surface (still works for any role; the UI gates this client-side).

### Query parameters
| Param | Type | Description |
|---|---|---|
| `page` | int ≥ 1 | (default 1) |
| `limit` | int 1–100 | (default 12) |
| `search` | string | OR across title / summary / description (insensitive) |
| `destination` | string | Exact match against `destinations` array |
| `minPrice` | number | Inclusive lower bound |
| `maxPrice` | number | Inclusive upper bound |
| `durationDays` | int | Exact match |
| `agencyId` | string | Restrict to one agency |
| `status` | enum | DRAFT \| PUBLISHED \| ARCHIVED (defaults to PUBLISHED) |
| `sortBy` | string | (default `createdAt`) |
| `sortOrder` | `asc` \| `desc` | (default `desc`) |

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Packages retrieved successfully.",
  "data": [ /* PublicPackage[] */ ],
  "meta": { "total": 142, "page": 1, "limit": 12, "totalPages": 12, "hasNextPage": true, "hasPreviousPage": false }
}
```

---

## 3. My Agency's Packages

`GET /packages/mine`  (role: `AGENCY`)

Same shape as `/packages`, restricted to packages owned by the caller's
agency. Returns every status (DRAFT included) so the dashboard can list
unpublished work.

---

## 4. Get Package by Slug

`GET /packages/slug/:slug`  (public)

```json
{ "success": true, "statusCode": 200, "data": { /* PublicPackage with agency mini-profile */ } }
```

**Common errors**
- `404 ERR_PACKAGE_NOT_FOUND`

---

## 5. Get Package by Id

`GET /packages/:id`  (public) — same shape as #4.

---

## 6. Update Package

`PATCH /packages/:id`  (role: `AGENCY` — owner only)

### Request body
Any subset of the create body **except `slug`** (immutable).

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicPackage */ } }
```

**Common errors**
- `404 ERR_PACKAGE_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`

---

## 7. Delete Package

`DELETE /packages/:id`  (role: `AGENCY | ADMIN | SUPER_ADMIN`)

Soft-deletes the package; bookings against it remain intact (foreign key
`onDelete: Restrict` on the package side).

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": null }
```

**Common errors**
- `404 ERR_PACKAGE_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED` — non-owner non-admin
