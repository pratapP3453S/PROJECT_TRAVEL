# Review Module — Developer Guide

The review module owns **polymorphic reviews** — the same `Review` row shape
applies to packages, agencies, and any future reviewable entity (trip
leaders, accommodations, …). The polymorphism is implemented via a **target
resolver registry**: each reviewable entity has its own `IReviewTargetResolver`,
and `ReviewService` routes by `ReviewTarget` enum value.

It is **closed for modification, open for extension**: adding a new
reviewable entity is one Prisma enum value + one resolver class + one entry
in `TARGET_RESOLVER_CLASSES`. `ReviewService`, `ReviewController`,
`ReviewRepository`, and every consumer stay untouched.

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Target adapter | `REVIEW_TARGET_RESOLVERS` *(multi-provider)* | `PackageTargetResolver`, `AgencyTargetResolver` | n/a (registry of classes) |
| Rating math | `REVIEW_RATING_AGGREGATOR` | `MeanRatingAggregator` | `REVIEW_AGGREGATOR_MODE` |

---

## Architecture in one picture

```
┌──────────────────────────────────────────────────────────────────────┐
│  HTTP                                                                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ ReviewController                                               │  │
│  │   POST   /reviews                          (AUTH)              │  │
│  │   GET    /reviews/:targetType/:targetId    (PUBLIC)            │  │
│  │   PATCH  /reviews/:id                      (AUTH, owner)       │  │
│  │   DELETE /reviews/:id                      (AUTH, owner)       │  │
│  └────────────┬───────────────────────────────────────────────────┘  │
│               │                                                      │
│  ┌────────────▼───────────────────────────────────────────────────┐  │
│  │ ReviewService — orchestrator                                   │  │
│  │   • Resolver lookup via Map<ReviewTarget, IReviewTargetResolver│  │
│  │   • Duplicate guard (one review per author × target)           │  │
│  │   • After every write: aggregator → resolver.applyRatingSummary│  │
│  └────────────┬─────────────────────────────────────────┬─────────┘  │
│               │                                         │            │
│  ┌────────────▼──────────────────────┐ ┌────────────────▼─────────┐  │
│  │ IReviewTargetResolver[]           │ │ IRatingAggregator        │  │
│  │  PackageTargetResolver            │ │ MeanRatingAggregator     │  │
│  │  AgencyTargetResolver             │ │ (avg + count)            │  │
│  │  (each: exists + applySummary)    │ │                          │  │
│  └───────────────────────────────────┘ └──────────────────────────┘  │
│               │                                                      │
│  ┌────────────▼───────────────────────────────────────────────────┐  │
│  │ ReviewRepository  (extends BaseRepository<Review>)             │  │
│  │   findActiveById, findExisting, listForTarget                  │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `review.controller.ts` | `ReviewController` | HTTP boundary; 4 endpoints. |
| `review.service.ts` | `ReviewService` | Orchestrator; routes by ReviewTarget through `targetMap`. |
| `review.repository.ts` | `ReviewRepository` | Prisma data access for the reviews table. |
| `review.module.ts` | `ReviewModule` | Dynamic module — multi-provider for resolvers, single registry for the aggregator. |
| `interfaces/review.interface.ts` | `PublicReview`, `RatingSummary`, `toPublicReview()` | Wire shapes + mapper. |
| `interfaces/review-target-resolver.interface.ts` | `IReviewTargetResolver` | OCP contract for one reviewable entity. |
| `interfaces/rating-aggregator.interface.ts` | `IRatingAggregator` | OCP contract for the rating math. |
| `strategies/package-target.resolver.ts` | `PackageTargetResolver` | Handles `ReviewTarget.PACKAGE`. |
| `strategies/agency-target.resolver.ts` | `AgencyTargetResolver` | Handles `ReviewTarget.AGENCY`. |
| `strategies/mean-rating.aggregator.ts` | `MeanRatingAggregator` | Default — arithmetic mean. |
| `constants/review.constants.ts` | DI tokens, defaults | Symbols + bounds. |

---

## Request flows

### Create review

`POST /reviews`  (auth)

```
client → POST /reviews  { targetType, targetId, rating, [title], content }
              │
              ▼
        JwtAuthGuard → authorId
              │
              ▼
        ReviewService.create(authorId, dto)
              │ ① requireResolver(targetType)        → REVIEW_TARGET_INVALID if absent
              │ ② resolver.exists(targetId)          → REVIEW_TARGET_INVALID if false
              │ ③ duplicate guard
              │       findExisting(author, target)   → REVIEW_ALREADY_EXISTS if found
              │ ④ INSERT review
              │ ⑤ syncSummary(targetType, targetId):
              │       a) IRatingAggregator.aggregate → { avg, count }
              │       b) resolver.applyRatingSummary → UPDATE target row
              ▼
        201  Review
```

The list-card snapshot (`ratingAverage`, `ratingCount`) on packages and
agencies is therefore always one write behind the latest review — never an
aggregate query at read time.

### List

`GET /reviews/:targetType/:targetId`  (public)

```
ReviewService.list(targetType, targetId, query)
       │ ReviewRepository.listForTarget — paginated, newest first,
       │   includes author mini-profile
       ▼
200  { items: PublicReview[], meta: PaginationMeta }
```

### Update / delete

Both require ownership. After the write, `syncSummary` is invoked again so
the snapshot stays accurate when, e.g., a 5★ review is edited down to 3★ or
deleted entirely.

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `REVIEW_AGGREGATOR_MODE` | `mean` | `mean` | Picks the IRatingAggregator. |

Module-internal constants (`constants/review.constants.ts`):

| Constant | Value | Purpose |
|---|---|---|
| `DEFAULT_LIMIT` | 10 | Fallback page size. |
| `MIN_RATING` / `MAX_RATING` | 1 / 5 | DTO bounds (also reflected in Swagger). |

---

## Extension points

### Add a new reviewable entity (e.g. TRIP_LEADER)

1. Add the value to the Prisma enum:
   ```prisma
   enum ReviewTarget {
     PACKAGE
     AGENCY
     TRIP_LEADER   // ← only edit
   }
   ```
   Migrate.

2. Implement the resolver in `strategies/trip-leader-target.resolver.ts`:
   ```ts
   @Injectable()
   export class TripLeaderTargetResolver implements IReviewTargetResolver {
     readonly target = ReviewTarget.TRIP_LEADER;
     constructor(private readonly prisma: PrismaService) {}
     async exists(id: string)  { /* … */ }
     async applyRatingSummary(id: string, s: RatingSummary) { /* … */ }
   }
   ```

3. Add ONE entry to `TARGET_RESOLVER_CLASSES` in `review.module.ts`:
   ```ts
   const TARGET_RESOLVER_CLASSES = [
     PackageTargetResolver,
     AgencyTargetResolver,
     TripLeaderTargetResolver,   // ← only edit
   ];
   ```

`ReviewService` picks it up automatically — its `targetMap` is built from
whatever the registry contains. Zero edits to the controller, service,
repository, or DTOs.

### Add a new rating algorithm (e.g. weighted)

1. Implement `IRatingAggregator` in `strategies/weighted-rating.aggregator.ts`.
2. Add to `AGGREGATOR_REGISTRY` and update `ReviewAggregatorMode`.
3. Set `REVIEW_AGGREGATOR_MODE=weighted` in the target environment.

---

## Data model touchpoints

`Review` (in `prisma/schema/review.schema.prisma`):

- **Composite unique** `(authorId, targetType, targetId)` enforces one
  review per (user, target) at the DB level. The service-layer probe that
  throws `REVIEW_ALREADY_EXISTS` exists so the duplicate surfaces as a
  domain error (409) rather than a Prisma `P2002`.
- **Soft delete** via `deletedAt` is the only delete path. The aggregator
  filters on `deletedAt: null` so deleted reviews disappear from the
  snapshot the next time `syncSummary` runs.

Target rows (`Package`, `Agency`):

- **Write only**: `ratingAverage`, `ratingCount`. Owned by ReviewService
  exclusively — never bump these from another module.

---

## Complexity & risk

- **Medium** complexity. The interesting design is the multi-provider
  resolver pattern; the rest is repository + write-through-snapshot.
- **Highest-risk area**: forgetting to call `syncSummary` after a write.
  Every write path in this service ends in that call — keep it that way.
  If a future bulk-import route is added, it MUST recompute summaries for
  every touched target; an O(N) summary loop is acceptable because the
  aggregator query is a single index scan.
- **Resolver defensiveness**: `requireResolver` throws
  `REVIEW_TARGET_INVALID` when no resolver matches. Without the DTO enum
  constraint this would be reachable in production; with it, it's still a
  useful guardrail against future enum changes that forget to register a
  resolver.
- **`AUTHOR_SELECT`** in the repository is the single place the included
  user shape is defined. Never write inline `include: { author: true }`.

---

## Inter-module contracts

| Consumer / Producer | Role |
|---|---|
| `Package` model | Receives `ratingAverage` / `ratingCount` snapshot writes from `PackageTargetResolver`. |
| `Agency` model | Receives `ratingAverage` / `ratingCount` snapshot writes from `AgencyTargetResolver`. |
| Frontend | Reads list-card ratings from the target row directly (single-query). |

---

## Adding a new review field

1. Add the column in `prisma/schema/review.schema.prisma` and migrate.
2. Decide if it is editable — if yes, extend `CreateReviewDto`. UpdateDto
   inherits via `PartialType` (and `OmitType` strips immutable target fields).
3. Decide if it is public — if yes, extend `PublicReview` and
   `toPublicReview()`.
4. If the field affects rating math (e.g. a `verifiedBooking: boolean`
   weighting), update the aggregator strategy — never branch in
   ReviewService.
5. Update Swagger decorators and this guide.
