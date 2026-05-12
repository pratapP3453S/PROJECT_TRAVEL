# Booking API Reference

Endpoints in the **Booking Module**. For global API standards (response
envelope, idempotency, error codes) see the [Root API Guide](../../../../docs/API.md).

> Examples below omit the standard `request` / `timing` / `server` envelope
> fields for brevity. `totalAmount` is serialised as a string to preserve
> decimal precision.

---

## 1. Create Booking

`POST /bookings`  (role: `TRAVELER` | `USER`)

### Headers
| Header | Required |
|---|---|
| `Authorization` | **Yes** (`Bearer <token>`) |
| `Idempotency-Key` | **Strongly recommended** — prevents duplicate bookings on retries (24 h window). |

### Request body
```json
{
  "packageId": "pkg-uuid",
  "travelDate": "2026-08-15",
  "groupSize": 2,
  "customizations": { "hotelTier": "premium", "removeWaterSports": true },
  "notes": "Vegan meals please"
}
```

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Booking placed successfully.",
  "data": {
    "id": "booking-uuid",
    "packageId": "pkg-uuid",
    "travelerId": "user-uuid",
    "reference": "TRP-3F2A91",
    "status": "PENDING",
    "travelDate": "2026-08-15T00:00:00.000Z",
    "groupSize": 2,
    "totalAmount": "16998",
    "currency": "INR",
    "customizations": { "hotelTier": "premium", "removeWaterSports": true },
    "notes": "Vegan meals please",
    "createdAt": "2026-05-10T22:41:03.182Z",
    "package": { "id": "…", "title": "…", "slug": "…", "images": ["…"] },
    "traveler": { "id": "…", "firstName": "…", "lastName": "…", "avatar": "…" }
  }
}
```

**Common errors**
- `404 ERR_PACKAGE_NOT_FOUND` — package absent or soft-deleted
- `409 ERR_PACKAGE_NOT_PUBLISHED` — package is DRAFT or ARCHIVED
- `403 ERR_INSUFFICIENT_PERMISSIONS` — caller's role disallowed
- `422 ERR_VALIDATION_FAILED`

---

## 2. List My Bookings

`GET /bookings/mine`  (auth)

Paginated list of the caller's bookings — newest first.

### Query parameters
| Param | Type | Description |
|---|---|---|
| `page` | int ≥ 1 | (default 1) |
| `limit` | int 1–100 | (default 10) |

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Bookings retrieved successfully.",
  "data": [ /* PublicBooking[] */ ],
  "meta": { "total": 4, "page": 1, "limit": 10, "totalPages": 1, "hasNextPage": false, "hasPreviousPage": false }
}
```

---

## 3. List Agency Bookings

`GET /bookings/agency`  (role: `AGENCY`)

Paginated list of bookings against the caller's agency packages.

Same shape as `/bookings/mine`, but the rows include both `traveler` and
`package` mini-profiles for the dashboard view.

**Common errors**
- `403 ERR_INSUFFICIENT_PERMISSIONS`
- `404 ERR_AGENCY_NOT_FOUND` — caller has not yet onboarded an agency

---

## 4. Get Booking by Id

`GET /bookings/:id`  (auth)

Authorisation is scoped:
- traveler → own bookings only
- agency owner → bookings against their packages only
- anyone else → `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicBooking */ } }
```

**Common errors**
- `404 ERR_BOOKING_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`

---

## 5. Set Booking Status (Agency)

`PATCH /bookings/:id/status`  (role: `AGENCY`)

### Allowed transitions
| from | next |
|---|---|
| PENDING | CONFIRMED, CANCELLED |
| CONFIRMED | COMPLETED, CANCELLED |

Anything else → `409 ERR_BOOKING_INVALID_STATUS_TRANSITION`.

### Request body
```json
{ "status": "CONFIRMED" }
```

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicBooking with new status */ } }
```

**Common errors**
- `404 ERR_BOOKING_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED` — booking is not against caller's agency
- `409 ERR_BOOKING_INVALID_STATUS_TRANSITION`

---

## 6. Cancel Booking (Traveler)

`DELETE /bookings/:id`  (auth, owner only)

### Allowed transitions
| from | result |
|---|---|
| PENDING | CANCELLED |
| CONFIRMED | CANCELLED |

Anything else → `409 ERR_BOOKING_NOT_CANCELLABLE`.

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "message": "Booking cancelled successfully.", "data": { /* PublicBooking */ } }
```

**Common errors**
- `404 ERR_BOOKING_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`
- `409 ERR_BOOKING_NOT_CANCELLABLE`
