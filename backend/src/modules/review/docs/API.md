# Review API Reference

Endpoints in the **Review Module**. For global API standards (response
envelope, idempotency, error codes) see the [Root API Guide](../../../../docs/API.md).

> Examples below omit the standard `request` / `timing` / `server` envelope
> fields for brevity. Reviews are polymorphic — the same shape applies to
> packages and agencies (and any future reviewable entity).

---

## 1. Create Review

`POST /reviews`  (auth)

Creates a review by the caller against (`targetType`, `targetId`).
Constraints:
- One review per (caller × target) — duplicates are rejected with
  `409 ERR_REVIEW_ALREADY_EXISTS`.
- `targetType` must match a registered resolver. Today: `PACKAGE`, `AGENCY`.
- `targetId` must point at a non-soft-deleted target row.

### Headers
| Header | Required |
|---|---|
| `Authorization` | **Yes** (`Bearer <token>`) |
| `Idempotency-Key` | Recommended (UUID) |

### Request body
```json
{
  "targetType": "PACKAGE",
  "targetId": "pkg-uuid",
  "rating": 5,
  "title": "Loved it",
  "content": "The Pangong night sky alone was worth the trip."
}
```
- `rating` is `1..5` (inclusive).
- `title` is optional, max 160 chars.
- `content` is required, 10–2000 chars.

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Review submitted successfully.",
  "data": {
    "id": "review-uuid",
    "authorId": "user-uuid",
    "targetType": "PACKAGE",
    "targetId": "pkg-uuid",
    "rating": 5,
    "title": "Loved it",
    "content": "…",
    "createdAt": "2026-05-10T22:41:03.182Z"
  }
}
```

After this call, the target row's `ratingAverage` and `ratingCount` are
recomputed and persisted — list cards will reflect the new value
immediately.

**Common errors**
- `400 ERR_REVIEW_TARGET_INVALID` — unknown target type or non-existent target id
- `409 ERR_REVIEW_ALREADY_EXISTS` — duplicate (author × target)
- `422 ERR_VALIDATION_FAILED`

---

## 2. List Reviews for a Target

`GET /reviews/:targetType/:targetId`  (public)

Paginated, newest first. Includes the author mini-profile.

### Path parameters
| Param | Description |
|---|---|
| `targetType` | `PACKAGE` \| `AGENCY` (string enum) |
| `targetId` | UUID of the target row |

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
  "message": "Reviews retrieved successfully.",
  "data": [
    {
      "id": "…",
      "rating": 5,
      "title": "Loved it",
      "content": "…",
      "createdAt": "…",
      "author": { "id": "…", "firstName": "…", "username": "…", "avatar": "…" }
    }
  ],
  "meta": { "total": 24, "page": 1, "limit": 10, "totalPages": 3, "hasNextPage": true, "hasPreviousPage": false }
}
```

---

## 3. Update Review

`PATCH /reviews/:id`  (auth, owner only)

Mutable fields: `rating`, `title`, `content`. `targetType` and `targetId` are
immutable — to "move" a review, delete and recreate.

### Request body (any subset)
```json
{ "rating": 4, "title": "Updated", "content": "…" }
```

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* Review */ } }
```

After this call, the target's rating snapshot is recomputed.

**Common errors**
- `404 ERR_REVIEW_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`

---

## 4. Delete Review

`DELETE /reviews/:id`  (auth, owner only)

Soft-deletes the review and recomputes the target's rating snapshot.

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "message": "Review deleted successfully.", "data": null }
```

**Common errors**
- `404 ERR_REVIEW_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`
