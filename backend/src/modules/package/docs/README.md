# Package Module — Developer Guide

The package module owns the **tourism package marketplace** — every product an
agency can sell. Four orthogonal concerns are externalised as strategies:

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Search engine | `PACKAGE_SEARCH_STRATEGY` | `PrismaPackageSearch` | `PACKAGE_SEARCH_MODE` |
| Pricing math | `PACKAGE_PRICING_POLICY` | `PerHeadPricingPolicy` | `PACKAGE_PRICING_MODE` |
| Publish gating | `PACKAGE_PUBLISH_POLICY` | `VerifiedAgencyPublishPolicy` | `PACKAGE_PUBLISH_MODE` |
| Slug derivation | `PACKAGE_SLUG_GENERATOR` | `DefaultPackageSlugGenerator` | `PACKAGE_SLUG_MODE` |

The pricing policy is **exported** from this module and consumed by
`BookingService` — pricing math has one definition, not two.

It is **closed for modification, open for extension**: swapping the search
engine to Elastic, adding seasonal pricing, or introducing subscription-tier
gating is a strategy class plus one registry entry. `PackageService` and
`PackageController` stay untouched.

---

## Architecture in one picture

```
┌─────────────────────────────────────────────────────────────────────┐
│  HTTP                                                               │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │ PackageController                                             │  │
│  │   POST   /packages          (AGENCY)                          │  │
│  │   GET    /packages          (PUBLIC, PUBLISHED-default)       │  │
│  │   GET    /packages/mine     (AGENCY — any status)             │  │
│  │   GET    /packages/slug/…   (PUBLIC)                          │  │
│  │   GET    /packages/:id      (PUBLIC)                          │  │
│  │   PATCH  /packages/:id      (owner)                           │  │
│  │   DELETE /packages/:id      (owner / ADMIN)                   │  │
│  └────────────┬──────────────────────────────────────────────────┘  │
│               │                                                     │
│  ┌────────────▼──────────────────────────────────────────────────┐  │
│  │ PackageService — orchestrator                                 │  │
│  │   • Resolve caller's Agency via AgencyService.findByOwner     │  │
│  │   • IPackagePublishPolicy.assertCanPublish(agency)            │  │
│  │   • Slug resolution via ISlugGenerator                        │  │
│  │   • Discovery → IPackageSearchStrategy                        │  │
│  │   • toPublic() — Prisma + agency mini-profile → PublicPackage │  │
│  └────────────┬───────────────────────────────────────────┬──────┘  │
│               │                                           │         │
│  ┌────────────▼─────────────────┐ ┌───────────────────────▼──────┐  │
│  │ PackageRepository            │ │ IPackageSearchStrategy       │  │
│  │ (single-row reads / writes)  │ │ (paginated discovery)        │  │
│  └──────────────────────────────┘ └──────────────────────────────┘  │
│                                                                     │
│  Exported provider                                                  │
│   PACKAGE_PRICING_POLICY → IPricingPolicy   (consumed by Booking)   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `package.controller.ts` | `PackageController` | HTTP boundary; 7 endpoints. |
| `package.service.ts` | `PackageService` | Orchestrates create / read / update / soft-delete + delegates discovery. |
| `package.repository.ts` | `PackageRepository` | Prisma data access for single-row reads/writes; counter bump. |
| `package.module.ts` | `PackageModule` | Dynamic module — four strategy registries. |
| `interfaces/package.interface.ts` | `PublicPackage`, `toPublicPackage()` | Wire shape + mapper. |
| `interfaces/package-search-strategy.interface.ts` | `IPackageSearchStrategy` | OCP contract for discovery. |
| `interfaces/pricing-policy.interface.ts` | `IPricingPolicy` | OCP contract for total computation. |
| `interfaces/publish-policy.interface.ts` | `IPackagePublishPolicy` | OCP contract for "may this agency publish?". |
| `strategies/prisma-package-search.strategy.ts` | `PrismaPackageSearch` | Default — Prisma `findMany` with filters. |
| `strategies/per-head-pricing.policy.ts` | `PerHeadPricingPolicy` | Default — total = unitPrice × groupSize. |
| `strategies/verified-agency.publish-policy.ts` | `VerifiedAgencyPublishPolicy` | Default — `agency.status === VERIFIED`. |
| `strategies/default-package-slug.generator.ts` | `DefaultPackageSlugGenerator` | Default — ASCII fold + hyphenate + collision suffix. |
| `constants/package.constants.ts` | DI tokens, defaults | Symbols + bounds. |

---

## Request flows

### Create package

`POST /packages`  (role: `AGENCY`)

```
client → POST /packages  { title, description, price, durationDays, destinations, … }
              │
              ▼
        JwtAuthGuard → ownerId
              │
              ▼
        PackageService.create(ownerId, dto)
              │ ① AgencyService.findByOwner(ownerId)        → 404 AGENCY_NOT_FOUND
              │ ② IPackagePublishPolicy.assertCanPublish(agency)
              │       └─ default rejects when status ≠ VERIFIED → 403 AGENCY_NOT_VERIFIED
              │ ③ slug:
              │       • dto.slug → check slugTaken → 409 PACKAGE_SLUG_TAKEN
              │       • else      → ISlugGenerator.generate(title, …)
              │ ④ PackageRepository.create({ …dto, slug, agencyId })
              ▼
        201  PublicPackage
```

### Public browse

`GET /packages?destination=Goa&minPrice=5000&page=1`  (public)

```
PackageController.list(query)
       │ status defaults to PUBLISHED if caller did not supply one
       ▼
PackageService.list(query)
       │ delegates to IPackageSearchStrategy.search(query)
       │   default (PrismaPackageSearch):
       │     WHERE deletedAt IS NULL
       │       AND status IN [PUBLISHED]
       │       AND (destinations @> [destination])    if supplied
       │       AND price BETWEEN minPrice AND maxPrice if supplied
       │       AND OR(title|summary|description ILIKE %search%) if supplied
       │     ORDER BY sortBy sortOrder
       ▼
200  { items: PublicPackage[], meta: PaginationMeta }
```

### Pricing consumption (cross-module)

`BookingService.create()` injects `PACKAGE_PRICING_POLICY` (exported here)
and calls:

```ts
totalAmount = pricingPolicy.computeTotal({
  unitPrice: pkg.price,
  groupSize: dto.groupSize,
  travelDate: new Date(dto.travelDate),
  customizations: dto.customizations,
});
```

The package layer never computes totals itself — it only owns the unit price.

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `PACKAGE_SEARCH_MODE` | `prisma` | `prisma` | Picks the IPackageSearchStrategy. |
| `PACKAGE_PRICING_MODE` | `per-head` | `per-head` | Picks the IPricingPolicy. |
| `PACKAGE_PUBLISH_MODE` | `requires-verified-agency` | `requires-verified-agency` | Picks the IPackagePublishPolicy. |
| `PACKAGE_SLUG_MODE` | `default` | `default` | Picks the ISlugGenerator. |

Module-internal constants (`constants/package.constants.ts`):

| Constant | Value | Purpose |
|---|---|---|
| `DEFAULT_LIMIT` | 12 | Fallback page size for browse. |
| `MAX_SLUG_LENGTH` | 120 | Cap for slug generation. |
| `SLUG_COLLISION_RETRIES` | 5 | Retry budget for slug suffixing. |

---

## Extension points

### Add Elastic / Meilisearch discovery

1. Implement `IPackageSearchStrategy` in
   `strategies/elastic-package-search.strategy.ts`. Fetch ids from the search
   engine, then hydrate via Prisma `findMany({ where: { id: { in: ids } } })`
   (keeps the response shape stable across engines).
2. Add ONE entry to `SEARCH_REGISTRY` in `package.module.ts`:
   ```ts
   const SEARCH_REGISTRY = {
     prisma:  PrismaPackageSearch,
     elastic: ElasticPackageSearch,    // ← only edit
   };
   ```
3. Update the `PackageSearchMode` union and set `PACKAGE_SEARCH_MODE=elastic`
   in the target environment.

### Add seasonal / promo pricing

1. Implement `IPricingPolicy` in `strategies/seasonal-pricing.policy.ts`:
   ```ts
   computeTotal({ unitPrice, groupSize, travelDate }) {
     const multiplier = isPeakSeason(travelDate) ? 1.25 : 1;
     return unitPrice.mul(groupSize).mul(multiplier);
   }
   ```
2. Add to `PRICING_REGISTRY` and update `PackagePricingMode`.
3. Set `PACKAGE_PRICING_MODE=seasonal` in the target environment.

`BookingService` will pick up the new total automatically — no booking-side
edits.

### Add a stricter publish gate

1. Implement `IPackagePublishPolicy` in
   `strategies/subscribed-agency.publish-policy.ts` (e.g. require an active
   subscription tier).
2. Add to `PUBLISH_REGISTRY` and update `PackagePublishMode`.

`PackageService.create()` already invokes the policy — no change.

---

## Data model touchpoints

`Package` (in `prisma/schema/package.schema.prisma`):

- **Read**: full row joined with the agency mini-profile.
- **Write on create**: all DTO fields + computed `slug` + `agencyId`.
- **Write on update**: any DTO field except `slug` (immutable).
- **Write on counter bump**: `bookingCount` (called by BookingService after a
  successful booking).
- **Write on soft-delete**: `deletedAt`.

The denormalised counters (`ratingAverage`, `ratingCount`, `bookingCount`) are
maintained by other modules:

- `bookingCount` ← BookingService
- `ratingAverage`, `ratingCount` ← ReviewService

Never bump these from outside their owning module — drift will surface as
inconsistent UI cards otherwise.

---

## Complexity & risk

- **Medium-high** complexity — five strategies in play, plus inter-module
  contracts.
- **Highest-risk area**: pricing policy contract. A change to `IPricingPolicy`
  is a breaking change for `BookingService` — coordinate the rollout.
- **Search engine swap**: keep the response shape (`PaginatedFindResult<Package>`
  with the agency mini-profile) stable across implementations. The frontend
  contract depends on it.
- **Slug uniqueness** is enforced by the DB (`@unique`) AND the service-layer
  probe — never remove the probe; without it the duplicate surfaces as a
  Prisma `P2002` instead of a clean 409.
- **Decimal precision**: prices are `Prisma.Decimal`. The mapper serialises
  to string (`.toString()`) so JS float math never enters the wire shape.
  Never `Number(price)` on the server.

---

## Inter-module contracts

| Consumer | Reason |
|---|---|
| `AgencyService.findByOwner` | Resolve caller's agency and gate publish. |
| `BookingService` | Consumes `PACKAGE_PRICING_POLICY` for total computation; calls `PackageService.findById` for the price snapshot. |
| `ReviewService` | Reads packages by id to validate review targets; writes `ratingAverage` / `ratingCount` directly via Prisma (single-statement, low coupling). |

---

## Adding a new package field

1. Add the column in `prisma/schema/package.schema.prisma` and migrate.
2. Decide if it is editable — if yes, extend `CreatePackageDto`; UpdateDto
   inherits via `PartialType`.
3. Decide if it is searchable — if yes, extend `PackageQueryDto` and the
   `where` builder in `PrismaPackageSearch.search`.
4. Decide if it is public — if yes, extend `PublicPackage` and
   `toPublicPackage()`.
5. Update Swagger decorators and this guide.
