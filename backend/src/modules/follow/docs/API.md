# Follow API Reference

Endpoints in the **Follow Module**. For global API standards (response envelope,
idempotency, error codes) see the [Root API Guide](../../../../docs/API.md).

> All routes are mounted under `/users/:userId/...` because each operation
> targets a user record. Examples below omit the standard
> `request` / `timing` / `server` envelope fields for brevity.

---

## 1. Follow a User

`POST /users/:userId/follow`

Creates the directed `me → :userId` edge.

### Headers
| Header | Required | Description |
|---|---|---|
| `Authorization` | **Yes** | `Bearer <access_token>` |

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "You are now following this user.",
  "data": null
}
```

**Common errors**
- `400 ERR_CANNOT_FOLLOW_SELF`
- `409 ERR_ALREADY_FOLLOWING`
- `401 ERR_UNAUTHORIZED`

---

## 2. Unfollow a User

`DELETE /users/:userId/follow`

Removes the directed `me → :userId` edge.

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "You have unfollowed this user.",
  "data": null
}
```

**Common errors**
- `409 ERR_NOT_FOLLOWING`

---

## 3. List Followers

`GET /users/:userId/followers`  (public)

Paginated list of users who follow `:userId`.

### Query parameters
| Param | Type | Description |
|---|---|---|
| `page` | int | 1-based page index (default 1) |
| `limit` | int | Items per page (default 20, max 100) |

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Followers retrieved successfully.",
  "data": [
    {
      "id": "edge-uuid",
      "createdAt": "2026-05-10T22:41:03.182Z",
      "follower": {
        "id": "user-uuid",
        "firstName": "Aisha",
        "lastName": "Khan",
        "username": "aisha",
        "avatar": "https://cdn.example.com/avatars/aisha.webp"
      }
    }
  ],
  "meta": { "total": 234, "page": 1, "limit": 20, "totalPages": 12, "hasNextPage": true, "hasPreviousPage": false }
}
```

---

## 4. List Following

`GET /users/:userId/following`  (public)

Paginated list of users `:userId` follows. Same shape as `/followers` but the
related user is exposed under `following`.

### Response (200 OK)
```json
{
  "data": [
    { "id": "edge-uuid", "createdAt": "…", "following": { "id": "…", "firstName": "…", "…": "…" } }
  ],
  "meta": { "…": "…" }
}
```

---

## 5. Follow Counts

`GET /users/:userId/follow-counts`  (public)

Cheap aggregate; uses two parallel `COUNT(*)` queries.

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "data": { "followers": 234, "following": 18 }
}
```
