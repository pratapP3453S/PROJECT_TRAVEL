# Agency Module — Developer Guide

The agency module owns the tourism-agency entity: profile creation, ownership,
public discovery, slug minting, and the verification lifecycle that gates
package publication.

It is **closed for modification, open for extension**: changing how an agency
becomes verified (manual review, auto-approve in dev, third-party KYC in
future) means adding one strategy class and one entry in
`VERIFICATION_POLICY_REGISTRY`. Nothing in `AgencyService` or
`AgencyController` changes.

---

## Architecture in one picture

```
┌──────────────────────────────────────────────────────────────────────┐
│  HTTP                                                                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ AgencyController                                               │  │
│  │  POST   /agencies                (AGENCY)                      │  │
│  │  GET    /agencies/me             (AGENCY)                      │  │
│  │  GET    /agencies                (PUBLIC, VERIFIED only)       │  │
│  │  GET    /agencies/slug/:slug     (PUBLIC)                      │  │
│  │  GET    /agencies/:id            (PUBLIC)                      │  │
│  │  PATCH  /agencies/:id            (owner only)                  │  │
│  │  PATCH  /agencies/:id/status     (ADMIN, SUPER_ADMIN)          │  │
│  │  DELETE /agencies/:id            (ADMIN, SUPER_ADMIN)          │  │
│  └─────────────────────┬──────────────────────────────────────────┘  │
│                        │                                             │
│  ┌─────────────────────▼──────────────────────────────────────────┐  │
│  │ AgencyService — orchestration                                  │  │
│  │   • One-agency-per-user invariant                              │  │
│  │   • Slug resolution → ISlugGenerator                           │  │
│  │   • Initial status   → IAgencyVerificationPolicy.initial()     │  │
│  │   • Status transition → IAgencyVerificationPolicy.canTransition│  │
│  │   • Ownership check on update                                  │  │
│  │   • toPublic() — Prisma row → PublicAgency                     │  │
│  └─────────────────────┬──────────────────────────────────────────┘  │
│                        │                                             │
│  ┌─────────────────────▼──────────────────────────────────────────┐  │
│  │ AgencyRepository (extends BaseRepository<Agency>)              │  │
│  │   findActiveById, findBySlug, findByOwnerId, slugTaken,        │  │
│  │   findAllPaginated                                             │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  DI tokens (AgencyModule.forRoot)                                    │
│   AGENCY_VERIFICATION_POLICY → IAgencyVerificationPolicy             │
│   AGENCY_SLUG_GENERATOR      → ISlugGenerator                        │
│                                                                      │
│  Strategy registry                                                   │
│   verification: manual → ManualVerificationPolicy                    │
│                 auto   → AutoVerificationPolicy                      │
│   slug:         default → DefaultSlugGenerator                       │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `agency.controller.ts` | `AgencyController` | HTTP boundary; eight endpoints, role-aware. |
| `agency.service.ts` | `AgencyService` | Owns rules around create / read / update / status / soft-delete. |
| `agency.repository.ts` | `AgencyRepository` | Prisma data access; soft-delete-aware reads. |
| `agency.module.ts` | `AgencyModule` | Dynamic module — picks the policy class from env. |
| `interfaces/agency.interface.ts` | `PublicAgency`, `toPublicAgency()` | Wire shape + mapper. |
| `interfaces/agency-verification-policy.interface.ts` | `IAgencyVerificationPolicy` | OCP contract for the lifecycle. |
| `interfaces/slug-generator.interface.ts` | `ISlugGenerator` | OCP contract for slug derivation. |
| `strategies/manual-verification.policy.ts` | `ManualVerificationPolicy` | Production default — admin must verify. |
| `strategies/auto-verification.policy.ts` | `AutoVerificationPolicy` | Dev convenience — auto-VERIFIED on create. |
| `strategies/default-slug.generator.ts` | `DefaultSlugGenerator` | ASCII fold + hyphenate + collision suffix. |
| `constants/agency.constants.ts` | DI tokens, defaults | Symbols + magic numbers. |

---

## Request flow — Create agency

`POST /agencies`  (role: `AGENCY`)

```
client → POST /agencies  { name, [slug?], contactEmail, … }
              │
              ▼
        JwtAuthGuard → ownerId from req.user
              │
              ▼
        AppValidationPipe → CreateAgencyDto
              │
              ▼
        AgencyController.create(ownerId, dto)
              │
              ▼
        AgencyService.create(ownerId, dto)
              │ ① reject if owner already has an agency  → 409 AGENCY_ALREADY_EXISTS
              │ ② resolve slug
              │      ├─ explicit dto.slug   → check slugTaken() → 409 AGENCY_SLUG_TAKEN
              │      └─ omitted              → ISlugGenerator.generate(name, slugTaken)
              │ ③ verificationPolicy.initialStatus()  (PENDING_VERIFICATION | VERIFIED)
              │ ④ AgencyRepository.create({ …dto, slug, status, ownerId })
              ▼
        201  { id, slug, status, … (PublicAgency shape) }
```

## Request flow — Status transition

`PATCH /agencies/:id/status`  (role: `ADMIN | SUPER_ADMIN`)

```
client → PATCH /agencies/:id/status  { status }
              │
              ▼
        RolesGuard → ADMIN | SUPER_ADMIN
              │
              ▼
        AgencyService.setStatus(id, next)
              │ ① load row → 404 AGENCY_NOT_FOUND
              │ ② verificationPolicy.canTransition(current, next)
              │      └─ false → 409 BOOKING_INVALID_STATUS_TRANSITION (with details)
              │ ③ repository.update(id, { status: next })
              ▼
        200  PublicAgency
```

---

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `AGENCY_VERIFICATION_MODE` | `manual` | Picks the IAgencyVerificationPolicy from `VERIFICATION_POLICY_REGISTRY`. Allowed: `manual`, `auto`. **Never set to `auto` in production.** |

Module-internal constants live in `constants/agency.constants.ts`:

| Constant | Value | Purpose |
|---|---|---|
| `AGENCY_DEFAULTS.MAX_SLUG_LENGTH` | 80 | Cap on slug length. |
| `AGENCY_DEFAULTS.SLUG_COLLISION_RETRIES` | 5 | Bounded retry budget for slug suffixing. |

---

## Extension points

### Add a new verification policy

1. Implement `IAgencyVerificationPolicy` under
   `src/modules/agency/strategies/<name>.policy.ts`.
2. Add ONE entry to `VERIFICATION_POLICY_REGISTRY` in
   `agency.module.ts`:
   ```ts
   const VERIFICATION_POLICY_REGISTRY = {
     manual: ManualVerificationPolicy,
     auto:   AutoVerificationPolicy,
     kyc:    KycVerificationPolicy,   // ← only edit
   };
   ```
3. Set `AGENCY_VERIFICATION_MODE=kyc` in the target environment.

`AgencyService`, `AgencyController`, and every consumer stay untouched.

### Add a new slug generator

1. Implement `ISlugGenerator` (see `default-slug.generator.ts`).
2. Add to `SLUG_GENERATOR_REGISTRY` and update the env switch (currently a
   single key — promote it to a `AGENCY_SLUG_MODE` env var when more than one
   generator exists).

---

## Data model touchpoints

`Agency` (in `prisma/schema/agency.schema.prisma`):

- **Read**: every field for owner / admin views; the public mapper drops
  `updatedAt` and `deletedAt`.
- **Write on create**: all DTO fields plus computed `slug`, `status`, `ownerId`.
- **Write on update**: any field except `slug` (immutable post-creation).
- **Write on status transition**: only `status`.
- **Write on soft-delete**: `deletedAt`.

The `Agency.ownerId @unique` constraint is the database-level guarantee for
"one agency per user"; the service-layer probe that throws
`AGENCY_ALREADY_EXISTS` exists so the duplicate surfaces as a domain error
rather than a Prisma `P2002`.

---

## Complexity & risk

- **Medium** complexity — most logic is routing + policy lookup.
- **Highest-risk area**: the verification policy and its transition table.
  A mistake here can either trap an agency in PENDING (stuck onboarding) or
  let a SUSPENDED agency slip back to VERIFIED without an explicit rule.
- Soft-delete is **mandatory**: never expose the `BaseRepository.findById()`
  shortcut directly because it does not filter `deletedAt`.
- Slug generation is bounded — `AGENCY_DEFAULTS.SLUG_COLLISION_RETRIES`
  prevents an unbounded loop if the slug space is exhausted for a given base.
- The public listing always filters to `VERIFIED` so unverified agencies are
  never visible to travelers, even by direct slug guess (slug is opaque).

---

## Inter-module contracts

- **`PackageService`** depends on `AgencyService.findByOwner()` to resolve
  the caller's agency, and rejects publish attempts when status ≠ VERIFIED.
- **`BookingService`** depends on `AgencyService.findByOwner()` to scope
  agency-side booking queries.
- **`ReviewService`** depends on the agencies table existing (target type
  `AGENCY`) but reads through Prisma directly, not through `AgencyService` —
  see review module docs for the rationale.

---

## Adding a new agency field

1. Add the column in `prisma/schema/agency.schema.prisma` and run
   `pnpm prisma migrate dev`.
2. Decide if it is public — if yes, extend `PublicAgency` and
   `toPublicAgency()`.
3. If editable by owner, extend `CreateAgencyDto` (and Update via
   `PartialType` already covers it).
4. Update Swagger decorators and this guide.
