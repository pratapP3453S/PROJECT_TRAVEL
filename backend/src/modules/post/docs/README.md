# Post Module — Developer Guide

The post module owns the **travel social graph**: posts, comments, likes, and
hashtags. Three orthogonal concerns are externalised as strategies so each can
evolve independently:

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Hashtag extraction | `HASHTAG_EXTRACTOR` | `RegexHashtagExtractor` | `POST_HASHTAG_MODE` |
| Visibility / access | `POST_VISIBILITY_POLICY` | `StandardVisibilityPolicy` | `POST_VISIBILITY_MODE` |
| Feed ordering | `FEED_RANKING_STRATEGY` | `ChronologicalFeedRanking` | `POST_FEED_RANKING` |

Lifecycle services are split by responsibility: **`PostService`** owns the
post itself, **`LikeService`** owns the like join, **`CommentService`** owns
the reply tree. Each has a single reason to change.

It is **closed for modification, open for extension**: adding a new ranking
algorithm, a stricter visibility regime, or an NLP-based tag extractor is a
new strategy class plus one registry entry — `PostController` and the existing
services stay untouched.

---

## Architecture in one picture

```
┌──────────────────────────────────────────────────────────────────────┐
│  HTTP                                                                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ PostController  (routes under /posts)                          │  │
│  │   posts:    POST/GET/PATCH/DELETE /posts                       │  │
│  │   feed:     GET /posts/feed   (PUBLIC, viewer-aware)           │  │
│  │   timeline: GET /posts/timeline                                │  │
│  │   author:   GET /posts/users/:userId                           │  │
│  │   likes:    POST/DELETE /posts/:id/like                        │  │
│  │   comments: POST/GET /posts/:id/comments,                      │  │
│  │             DELETE /posts/comments/:commentId                  │  │
│  └────────────┬─────────────┬─────────────────┬──────────────────┘   │
│               │             │                 │                      │
│  ┌────────────▼───┐ ┌───────▼─────┐ ┌─────────▼────────┐             │
│  │ PostService    │ │ LikeService │ │ CommentService   │             │
│  │ • create       │ │ • like      │ │ • addComment     │             │
│  │ • update       │ │ • unlike    │ │ • list           │             │
│  │ • soft-delete  │ │             │ │ • remove         │             │
│  │ • feed/timeline│ │             │ │                  │             │
│  │ • detail (vis) │ │             │ │                  │             │
│  └────────┬───────┘ └─────┬───────┘ └────────┬─────────┘             │
│           │               │                  │                       │
│  ┌────────▼───────────────▼──────────────────▼──────────────────┐    │
│  │ PostRepository (extends BaseRepository<Post>)                │    │
│  │   $transaction-bound: post + hashtags, like + counter,       │    │
│  │   comment + counter                                          │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  DI tokens (PostModule.forRoot)                                      │
│   HASHTAG_EXTRACTOR        → IHashtagExtractor                       │
│   POST_VISIBILITY_POLICY   → IPostVisibilityPolicy                   │
│   FEED_RANKING_STRATEGY    → IFeedRanking                            │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `post.controller.ts` | `PostController` | HTTP boundary; 12 endpoints. |
| `services/post.service.ts` | `PostService` | Post CRUD + feed composition. |
| `services/like.service.ts` | `LikeService` | Like / unlike with idempotency guard. |
| `services/comment.service.ts` | `CommentService` | Comments + 1-level reply nesting. |
| `post.repository.ts` | `PostRepository` | Prisma data access; transaction owner. |
| `post.module.ts` | `PostModule` | Dynamic module — three strategy registries. |
| `interfaces/post.interface.ts` | `PublicPost`, `PublicComment`, `AuthorMini` | Wire shapes. |
| `interfaces/hashtag-extractor.interface.ts` | `IHashtagExtractor` | OCP contract. |
| `interfaces/post-visibility-policy.interface.ts` | `IPostVisibilityPolicy` | OCP contract. |
| `interfaces/feed-ranking.interface.ts` | `IFeedRanking` | OCP contract. |
| `strategies/regex-hashtag.extractor.ts` | `RegexHashtagExtractor` | Default — `#tag` regex with bounds. |
| `strategies/standard-visibility.policy.ts` | `StandardVisibilityPolicy` | Default — PUBLIC/FOLLOWERS/PRIVATE. |
| `strategies/chronological-feed.ranking.ts` | `ChronologicalFeedRanking` | Default — `createdAt desc, id desc`. |
| `constants/post.constants.ts` | DI tokens, defaults | Symbols + bounds. |

---

## Request flows

### Create post

`POST /posts`

```
client → POST /posts  { content, [images], [location], [visibility], [hashtags] }
              │
              ▼
        JwtAuthGuard → authorId
              │
              ▼
        PostService.create(authorId, dto)
              │ ① IHashtagExtractor.extract(content, dto.hashtags)
              │       → bounded, lower-case, deduplicated tag list
              │ ② PostRepository.createPost(...) — single $transaction:
              │       a) INSERT post
              │       b) UPSERT each hashtag
              │       c) INSERT post_hashtags joins
              ▼
        201  PublicPost
```

### Public feed

`GET /posts/feed?hashtag=…`  (public)

```
PostController.feed(query, req)
       │ viewerId = req.user?.id ?? null
       ▼
PostService.feed(query, { viewerId }, { hashtag })
       │ visibilities = visibilityPolicy.allowedVisibilitiesForList({ viewerId })
       │     anon → [PUBLIC]; signed-in → [PUBLIC, FOLLOWERS]
       │ orderBy = feedRanking.orderBy()
       ▼
PostRepository.findFeed(query, { hashtag, visibilities }, orderBy)
       │ WHERE deletedAt IS NULL
       │   AND visibility IN (visibilities)
       │   AND (hashtag filter via post_hashtags join, when present)
       ▼
200  { items: PublicPost[], meta: PaginationMeta }
```

### Detail

`GET /posts/:id`  (public, viewer-aware)

```
PostService.findByIdForViewer(id, { viewerId })
       │ ① PostRepository.findActivePostById → 404 POST_NOT_FOUND if absent
       │ ② IPostVisibilityPolicy.canView(post, { viewerId })
       │       false → 404 POST_NOT_FOUND  (deliberate — never leak existence)
       ▼
200  PublicPost
```

### Like / unlike

```
POST /posts/:id/like
       │
       ▼
LikeService.like(postId, userId)
       │ ① PostService.requireById(postId)        → 404 POST_NOT_FOUND
       │ ② PostRepository.findLike(postId, userId) → 409 POST_ALREADY_LIKED if exists
       │ ③ PostRepository.likePost   ⇣ in $transaction
       │       INSERT like
       │       UPDATE post SET likeCount = likeCount + 1
       ▼
200  { message: "Post liked." }
```

`DELETE /posts/:id/like` mirrors the above with `POST_NOT_LIKED` (409) when
no edge exists.

### Comments

```
POST /posts/:id/comments  { content, [parentId] }
       │
       ▼
CommentService.addComment(postId, authorId, content, parentId?)
       │ ① PostService.requireById(postId)        → 404 POST_NOT_FOUND
       │ ② if parentId:
       │       PostRepository.findActiveCommentById(parentId)
       │       reject if absent or postId mismatch → 404 COMMENT_NOT_FOUND
       │ ③ PostRepository.createComment ⇣ $transaction
       │       INSERT comment
       │       UPDATE post SET commentCount = commentCount + 1
       ▼
201  PublicComment
```

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `POST_HASHTAG_MODE` | `regex` | `regex` | Picks the IHashtagExtractor. |
| `POST_VISIBILITY_MODE` | `standard` | `standard` | Picks the IPostVisibilityPolicy. |
| `POST_FEED_RANKING` | `chronological` | `chronological` | Picks the IFeedRanking. |

Module-internal constants (`constants/post.constants.ts`):

| Constant | Value | Purpose |
|---|---|---|
| `MAX_HASHTAGS_PER_POST` | 20 | Cap on extracted tags per post. |
| `MIN_HASHTAG_LENGTH` / `MAX_HASHTAG_LENGTH` | 2 / 40 | Tag length bounds. |
| `DEFAULT_FEED_LIMIT` | 10 | Fallback page size for feed/timeline. |
| `DEFAULT_COMMENTS_LIMIT` | 20 | Fallback page size for comment lists. |

---

## Extension points

### Add a new feed ranking (e.g. trending)

1. Implement `IFeedRanking` in `strategies/trending-feed.ranking.ts`:
   ```ts
   @Injectable()
   export class TrendingFeedRanking implements IFeedRanking {
     orderBy() { return [{ likeCount: 'desc' }, { createdAt: 'desc' }]; }
   }
   ```
2. Add ONE entry to `FEED_RANKING_REGISTRY` in `post.module.ts`:
   ```ts
   const FEED_RANKING_REGISTRY = {
     chronological: ChronologicalFeedRanking,
     trending:      TrendingFeedRanking,   // ← only edit
   };
   ```
3. Update the `FeedRankingMode` union and set `POST_FEED_RANKING=trending` in
   the target environment.

### Add a stricter visibility regime

1. Implement `IPostVisibilityPolicy` in `strategies/strict-visibility.policy.ts`.
2. Add to `VISIBILITY_POLICY_REGISTRY` and update `VisibilityPolicyMode`.

### Replace the hashtag extractor

1. Implement `IHashtagExtractor`. Maintain the contract:
   bounded, lower-case, deduplicated, no I/O.
2. Add to `HASHTAG_EXTRACTOR_REGISTRY` and update `HashtagExtractorMode`.

`PostController`, `PostService`, `LikeService`, `CommentService`, and
`PostRepository` stay untouched in every case.

---

## Data model touchpoints

| Table | Writes | Reads |
|---|---|---|
| `posts` | INSERT (create), UPDATE (update / counters / soft-delete) | feed, timeline, byAuthor, detail |
| `comments` | INSERT (addComment), UPDATE deletedAt (remove) | listComments, parent lookup |
| `likes` | INSERT (like), DELETE (unlike) | findLike (idempotency probe) |
| `hashtags` | UPSERT inside post create/update transaction | hashtag-filter join |
| `post_hashtags` | INSERT inside post create/update transaction | hashtag-filter join |

Counter consistency: `posts.likeCount` and `posts.commentCount` are kept in
sync inside the **same** Prisma `$transaction` as the join-row write. Drift
is only possible if the transaction is half-applied — Prisma's bulk write
guarantees prevent that for our access patterns.

---

## Complexity & risk

- **Medium-high** complexity. The interesting risk surface is hashtag handling
  + visibility enforcement.
- **Highest-risk area**: the `findFeed` `where` clause. A mistake here can
  surface PRIVATE or FOLLOWERS posts to the wrong viewer. Always go through
  `IPostVisibilityPolicy.allowedVisibilitiesForList()` — never inline a
  visibility filter at a call site.
- **Detail leak guard**: `findByIdForViewer` returns `POST_NOT_FOUND` for
  both "absent" and "not visible" so we don't reveal the existence of private
  posts to non-owners.
- **`AUTHOR_SELECT`**: the single `select` block at the top of the repository
  is the only place the included user shape is defined. Never write inline
  `include: { author: true }` — that would also surface `password`,
  `refreshToken`, etc.
- **Hashtag bounds**: tags shorter than 2 or longer than 40 characters are
  silently dropped. If product requires explicit feedback to the user, surface
  it from the controller — never relax the extractor contract.

---

## Inter-module contracts

- **`FollowModule`** — `findFeed` joins through `follows` when
  `filters.followerOf` is set. There is no cross-service call; Prisma resolves
  the relation natively.
- **Future `NotificationModule`** — emit events from the services
  (`PostService.create`, `LikeService.like`, `CommentService.addComment`).
  Never from the repository.
- **Frontend** — the wire shape is stable: `PublicPost` / `PublicComment` from
  `interfaces/post.interface.ts`. Any addition here is a non-breaking change
  as long as new fields are optional.

---

## Adding a new post field

1. Add the column in `prisma/schema/post.schema.prisma` and migrate.
2. Decide if it is editable — if yes, extend `CreatePostDto` (UpdatePostDto
   inherits via `PartialType`).
3. Decide if it is public — if yes, extend `PublicPost` and any mappers.
4. If the field affects feed visibility, fold it into `IPostVisibilityPolicy`
   — never add ad-hoc `where` clauses to `findFeed`.
5. Update Swagger decorators and this guide.
