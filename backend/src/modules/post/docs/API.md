# Post API Reference

Endpoints in the **Post Module** — posts, comments, likes, hashtag-filtered
feeds. For global API standards (response envelope, idempotency, error codes)
see the [Root API Guide](../../../../docs/API.md).

> Examples below omit the standard `request` / `timing` / `server` envelope
> fields for brevity. Public endpoints accept an optional `Bearer` token; the
> visibility policy uses `req.user.id` when present to evaluate
> `FOLLOWERS`-only posts.

---

## 1. Create Post

`POST /posts`

### Headers
| Header | Required | Description |
|---|---|---|
| `Authorization` | **Yes** | `Bearer <access_token>` |
| `Idempotency-Key` | Recommended | UUID; prevents duplicate posts on retries (24 h window). |

### Request body
```json
{
  "content": "Sunset over Pangong was unreal. #LehLadakh #Bikeride",
  "images": ["https://cdn.example.com/posts/abc.webp"],
  "location": "Leh, Ladakh",
  "visibility": "PUBLIC",
  "hashtags": ["LehLadakh"]
}
```
- `hashtags` is optional — the server will additionally extract any inline
  `#tags` from `content` and merge them with this list.

### Response (201 Created)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Post created successfully.",
  "data": {
    "id": "post-uuid",
    "authorId": "user-uuid",
    "content": "…",
    "images": ["…"],
    "location": "Leh, Ladakh",
    "visibility": "PUBLIC",
    "likeCount": 0,
    "commentCount": 0,
    "createdAt": "2026-05-10T22:41:03.182Z"
  }
}
```

**Common errors**
- `422 ERR_VALIDATION_FAILED`
- `401 ERR_UNAUTHORIZED`

---

## 2. Public Feed

`GET /posts/feed`  (public, viewer-aware)

### Query parameters
| Param | Type | Description |
|---|---|---|
| `page` | int ≥ 1 | Page index (default 1) |
| `limit` | int 1–100 | Items per page (default 10) |
| `hashtag` | string | Lower-case tag (no `#`); filters via `post_hashtags` join |

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Posts retrieved successfully.",
  "data": [
    {
      "id": "…",
      "content": "…",
      "likeCount": 12,
      "commentCount": 3,
      "author": { "id": "…", "firstName": "…", "username": "…", "avatar": "…" },
      "hashtags": [{ "hashtag": { "id": "…", "tag": "lehladakh" } }]
    }
  ],
  "meta": { "total": 217, "page": 1, "limit": 10, "totalPages": 22, "hasNextPage": true, "hasPreviousPage": false }
}
```

Visibility filter:
- Anonymous viewer → only `visibility = PUBLIC`.
- Signed-in viewer → `[PUBLIC, FOLLOWERS]` (then per-row policy on detail).

---

## 3. Following Timeline

`GET /posts/timeline`  (auth required)

Same shape as `/posts/feed` but additionally restricts to authors the caller
follows (joined through the `follows` table).

**Common errors**
- `401 ERR_UNAUTHORIZED`

---

## 4. Posts by Author

`GET /posts/users/:userId`  (public)

Same response shape as `/posts/feed`. Visibility is still policy-evaluated, so
non-followers will never see another user's `FOLLOWERS`-only posts here.

---

## 5. Get Post Detail

`GET /posts/:id`  (public, viewer-aware)

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicPost */ } }
```

**Common errors**
- `404 ERR_POST_NOT_FOUND` *(returned for both "absent" and "not visible to viewer")*

---

## 6. Update Post

`PATCH /posts/:id`  (auth, owner only)

### Request body
Any subset of `CreatePostDto`. If `content` or `hashtags` change, the tag set
is recomputed and replaced atomically.

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": { /* PublicPost */ } }
```

**Common errors**
- `404 ERR_POST_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`

---

## 7. Delete Post

`DELETE /posts/:id`  (auth, owner only)

Soft delete — the row is retained with `deletedAt` set.

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "data": null }
```

---

## 8. Like Post

`POST /posts/:id/like`  (auth)

### Response (200 OK)
```json
{ "success": true, "statusCode": 200, "message": "Post liked.", "data": null }
```

**Common errors**
- `409 ERR_POST_ALREADY_LIKED`
- `404 ERR_POST_NOT_FOUND`

---

## 9. Unlike Post

`DELETE /posts/:id/like`  (auth)

```json
{ "success": true, "statusCode": 200, "message": "Post unliked.", "data": null }
```

**Common errors**
- `409 ERR_POST_NOT_LIKED`

---

## 10. Add Comment

`POST /posts/:id/comments`  (auth)

### Request body
```json
{
  "content": "Great shot — which lens?",
  "parentId": "optional-parent-comment-uuid"
}
```

### Response (201 Created)
```json
{ "success": true, "statusCode": 201, "data": { /* PublicComment */ } }
```

**Common errors**
- `404 ERR_POST_NOT_FOUND`
- `404 ERR_COMMENT_NOT_FOUND` — when `parentId` is supplied but does not
  belong to this post.

---

## 11. List Comments

`GET /posts/:id/comments`  (public)

### Response (200 OK)
```json
{
  "success": true,
  "statusCode": 200,
  "data": [
    {
      "id": "…",
      "content": "…",
      "author": { "…": "…" },
      "replies": [{ "id": "…", "content": "…", "author": { "…": "…" } }]
    }
  ],
  "meta": { "…": "…" }
}
```

Top-level comments are returned newest-first; replies are nested newest-last
(reading order).

---

## 12. Delete Comment

`DELETE /posts/comments/:commentId`  (auth, owner only)

```json
{ "success": true, "statusCode": 200, "data": null }
```

**Common errors**
- `404 ERR_COMMENT_NOT_FOUND`
- `403 ERR_RESOURCE_OWNERSHIP_REQUIRED`
