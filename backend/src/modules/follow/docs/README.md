# Follow Module — Developer Guide

The follow module owns the **directed follow graph** between users
(`followerId → followingId`). It is a thin orchestrator: every allow/deny
decision is delegated to an `IFollowPolicy` strategy so the product can switch
between an open network, a follow-request workflow, or a block / mute regime
without touching `FollowService`.

It is **closed for modification, open for extension**: to introduce a new
follow regime, implement `IFollowPolicy`, add one entry to
`FOLLOW_POLICY_REGISTRY`, and set `FOLLOW_POLICY_MODE`.

---

## Architecture in one picture

```
┌──────────────────────────────────────────────────────────────────────┐
│  HTTP                                                                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ FollowController  (mounted under /users)                       │  │
│  │  POST   /users/:userId/follow         (auth)                   │  │
│  │  DELETE /users/:userId/follow         (auth)                   │  │
│  │  GET    /users/:userId/followers      (PUBLIC)                 │  │
│  │  GET    /users/:userId/following      (PUBLIC)                 │  │
│  │  GET    /users/:userId/follow-counts  (PUBLIC)                 │  │
│  └────────────────────┬───────────────────────────────────────────┘  │
│                       │                                              │
│  ┌────────────────────▼───────────────────────────────────────────┐  │
│  │ FollowService — orchestrator                                   │  │
│  │   delegates every allow/deny decision to IFollowPolicy         │  │
│  └────────────────────┬──────────────────────────┬────────────────┘  │
│                       │                          │                   │
│  ┌────────────────────▼──────────────┐ ┌─────────▼────────────────┐  │
│  │ IFollowPolicy (DI: FOLLOW_POLICY) │ │ FollowRepository         │  │
│  │   assertCanFollow / Unfollow      │ │   findEdge, createEdge,  │  │
│  │   default: OpenFollowPolicy       │ │   deleteEdge, listX,     │  │
│  │                                   │ │   counts                 │  │
│  └───────────────────────────────────┘ └──────────────────────────┘  │
│                                                                      │
│  Strategy registry (FollowModule.forRoot)                            │
│   open    → OpenFollowPolicy        (default)                        │
│   request → RequestFollowPolicy     (planned: approval workflow)     │
│   blocked → BlockedFollowPolicy     (planned: block / mute lists)    │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `follow.controller.ts` | `FollowController` | HTTP boundary — five routes mounted under `/users`. |
| `follow.service.ts` | `FollowService` | Thin orchestrator; delegates to IFollowPolicy. |
| `follow.repository.ts` | `FollowRepository` | Prisma data access for the `follows` table. |
| `follow.module.ts` | `FollowModule` | Dynamic module — picks the policy class from env. |
| `interfaces/follow-policy.interface.ts` | `IFollowPolicy` | OCP contract for follow rules. |
| `interfaces/follow.interface.ts` | `FollowerEdge`, `FollowingEdge`, `FollowCounts` | Wire shapes. |
| `strategies/open-follow.policy.ts` | `OpenFollowPolicy` | Default — public network with self-follow + duplicate guard. |
| `constants/follow.constants.ts` | DI tokens | Symbols + mode type. |

---

## Request flows

### Follow

`POST /users/:userId/follow` (auth)

```
client → POST /users/:userId/follow
              │
              ▼
        JwtAuthGuard → me.id
              │
              ▼
        FollowService.follow(me.id, userId)
              │ ① IFollowPolicy.assertCanFollow(me.id, userId)
              │       │
              │       ▼   OpenFollowPolicy:
              │            • me.id === userId    → 400 CANNOT_FOLLOW_SELF
              │            • edge exists already → 409 ALREADY_FOLLOWING
              │ ② FollowRepository.createEdge(me.id, userId)
              ▼
        201 { message: "You are now following this user." }
```

### Unfollow

`DELETE /users/:userId/follow` (auth)

```
FollowService.unfollow(me.id, userId)
       │ ① policy.assertCanUnfollow → 409 NOT_FOLLOWING if no edge
       │ ② FollowRepository.deleteEdge
       ▼
200
```

### Lists & counts

The list endpoints page through the join table and `include` the related
user mini-profile (`id, firstName, lastName, username, avatar`) so the
frontend renders avatars without a second round-trip.

`counts` returns `{ followers, following }` in a single response. Both queries
run in parallel via `Promise.all`.

---

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `FOLLOW_POLICY_MODE` | `open` | Picks the IFollowPolicy from `FOLLOW_POLICY_REGISTRY`. Currently only `open` is implemented; `request` and `blocked` slots are reserved. |

---

## Extension points

### Add a new follow policy

1. Implement `IFollowPolicy` under `src/modules/follow/strategies/<name>.policy.ts`.
2. Add ONE entry to `FOLLOW_POLICY_REGISTRY` in `follow.module.ts`:
   ```ts
   const FOLLOW_POLICY_REGISTRY = {
     open:    OpenFollowPolicy,
     request: RequestFollowPolicy,    // ← only edit
   };
   ```
3. Update the `FollowPolicyMode` union in `constants/follow.constants.ts`.
4. Set `FOLLOW_POLICY_MODE=request` in the target environment.

`FollowService`, `FollowController`, and every consumer stay untouched.

### Add metadata to the edge

If you need to capture, e.g., a `notesEnabled` toggle on the edge:

1. Add the column to `prisma/schema/follow.schema.prisma`.
2. Surface it through `FollowRepository.createEdge()` (extra param).
3. Expose a setter route only if it makes product sense — never reuse the
   follow / unfollow routes for it.

---

## Data model touchpoints

`Follow` (in `prisma/schema/follow.schema.prisma`):

- `followerId`, `followingId`: the directed pair, composite-unique.
- `createdAt`: only timestamp on the row — sort key for the followers /
  following lists.
- No soft-delete: an unfollow is a destructive delete because the audit value
  of "you used to follow X" is low and the storage cost would be unjustified.

The graph is consumed by:

- **`PostService.feed()`** — when called with `filters.followerOf`, the SQL
  joins through `Follow` to limit posts to authors the caller follows. This is
  the "Following" timeline on the frontend.

---

## Complexity & risk

- **Low** complexity — three writes, three reads, one strategy.
- **Highest-risk area**: composite-unique constraint races. Two concurrent
  follow attempts will result in one success and one Prisma `P2002` — the
  `OpenFollowPolicy` `findEdge` precheck reduces this to a clean 409, but
  callers should still treat 409 as success.
- The repository deliberately uses `select` for the included user mini-profile
  to avoid leaking `password`, `refreshToken`, etc.
- Counts are not cached. Add a CacheService layer here if the follower-count
  read becomes hot (typical celebrity-skew pattern).

---

## Inter-module contracts

- **`PostService`** consumes the graph via Prisma `where` clause; there is no
  service-to-service call. This is intentional — the relation is a join, not
  a workflow, and routing through `FollowService` would add latency for no
  encapsulation gain.
- Future **`Notification`** module will subscribe to follow events when added.
  Emit the event from `FollowService.follow()` — never from the repository.
