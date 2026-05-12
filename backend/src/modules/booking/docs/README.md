# Booking Module — Developer Guide

The booking module owns the **traveler ↔ agency contract** — every booking
request, status transition, and cancellation. Three orthogonal concerns are
externalised as strategies:

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Lifecycle (allowed transitions) | `BOOKING_STATUS_MACHINE` | `StandardBookingStatusMachine` | `BOOKING_STATUS_MODE` |
| Reference shape | `BOOKING_REFERENCE_GENERATOR` | `RandomHexReferenceGenerator` | `BOOKING_REFERENCE_MODE` |
| Pricing math | `PACKAGE_PRICING_POLICY` *(from PackageModule)* | `PerHeadPricingPolicy` | `PACKAGE_PRICING_MODE` |

Pricing is **deliberately consumed from PackageModule** so the math has one
definition. Any new pricing strategy added in `package/strategies` is
automatically picked up here without a booking-side edit.

It is **closed for modification, open for extension**: an "auto-confirm" mode
or a multi-step refund flow is a new strategy class plus one registry entry.
`BookingService` and `BookingController` stay untouched.

---

## Architecture in one picture

```
┌──────────────────────────────────────────────────────────────────────┐
│  HTTP                                                                │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ BookingController                                              │  │
│  │   POST   /bookings              (TRAVELER)                     │  │
│  │   GET    /bookings/mine         (AUTH)                         │  │
│  │   GET    /bookings/agency       (AGENCY)                       │  │
│  │   GET    /bookings/:id          (AUTH, scoped)                 │  │
│  │   PATCH  /bookings/:id/status   (AGENCY)                       │  │
│  │   DELETE /bookings/:id          (TRAVELER, owner)              │  │
│  └────────────┬───────────────────────────────────────────────────┘  │
│               │                                                      │
│  ┌────────────▼───────────────────────────────────────────────────┐  │
│  │ BookingService — orchestrator                                  │  │
│  │   • Resolve package (must be PUBLISHED)                        │  │
│  │   • IPricingPolicy.computeTotal(...)  ← PACKAGE_PRICING_POLICY │  │
│  │   • IBookingReferenceGenerator.generate()                      │  │
│  │   • IBookingStatusMachine for transitions                      │  │
│  │   • Ownership scoping for detail / agency views                │  │
│  └────────────┬───────────────────────────────────────────────────┘  │
│               │                                                      │
│  ┌────────────▼─────────────────────────────────────────────────┐    │
│  │ BookingRepository (extends BaseRepository<Booking>)          │    │
│  │   findActiveById, findByReference,                           │    │
│  │   findForTraveler, findForAgency                             │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  DI tokens (BookingModule.forRoot)                                   │
│   BOOKING_STATUS_MACHINE       → IBookingStatusMachine               │
│   BOOKING_REFERENCE_GENERATOR  → IBookingReferenceGenerator          │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `booking.controller.ts` | `BookingController` | HTTP boundary; 6 endpoints. |
| `booking.service.ts` | `BookingService` | Orchestrates create / cancel / status / scoped reads. |
| `booking.repository.ts` | `BookingRepository` | Prisma data access (with package + traveler includes). |
| `booking.module.ts` | `BookingModule` | Dynamic module — two strategy registries; imports Agency + Package. |
| `interfaces/booking.interface.ts` | `PublicBooking`, `toPublicBooking()` | Wire shape + mapper. |
| `interfaces/booking-status-machine.interface.ts` | `IBookingStatusMachine`, `BookingActor` | OCP contract for the lifecycle. |
| `interfaces/booking-reference-generator.interface.ts` | `IBookingReferenceGenerator` | OCP contract for the reference code. |
| `strategies/standard-booking-status.machine.ts` | `StandardBookingStatusMachine` | Default lifecycle (per-actor table). |
| `strategies/random-hex-reference.generator.ts` | `RandomHexReferenceGenerator` | Default — `TRP-` + 6 hex chars. |
| `constants/booking.constants.ts` | DI tokens, defaults | Symbols + currency + bytes. |

---

## Status machine (default)

| from \ to | by TRAVELER | by AGENCY | by ADMIN |
|---|---|---|---|
| PENDING | CANCELLED | CONFIRMED, CANCELLED | — |
| CONFIRMED | CANCELLED | COMPLETED, CANCELLED | — |
| CANCELLED | — | — | REFUNDED |
| COMPLETED | — | — | REFUNDED |
| REFUNDED | — | — | — *(terminal)* |

Reading rule: each cell encodes a real support workflow. Loosening a rule is
rarely safe without a coordinated UI change because the dashboard renders
only the cells declared here.

---

## Request flows

### Create booking

`POST /bookings`  (role: `TRAVELER` | `USER`)

```
client → POST /bookings  { packageId, travelDate, groupSize, [customizations], [notes] }
              │
              ▼
        JwtAuthGuard → travelerId
              │
              ▼
        BookingService.create(travelerId, dto)
              │ ① PackageService.findById(dto.packageId)         → 404 PACKAGE_NOT_FOUND
              │ ② reject if pkg.status !== PUBLISHED              → 409 PACKAGE_NOT_PUBLISHED
              │ ③ totalAmount = IPricingPolicy.computeTotal({
              │       unitPrice: pkg.price,
              │       groupSize, travelDate, customizations
              │     })  ← uses PACKAGE_PRICING_POLICY (see Package module)
              │ ④ reference = IBookingReferenceGenerator.generate()
              │ ⑤ status   = IBookingStatusMachine.initialStatus()  (PENDING)
              │ ⑥ INSERT booking
              │ ⑦ packages.bookingCount += 1   (denormalised counter)
              ▼
        201  PublicBooking  (with package + traveler mini-profiles)
```

### Cancel (traveler)

`DELETE /bookings/:id`

```
BookingService.cancel(id, travelerId)
       │ ① findById → 404 BOOKING_NOT_FOUND
       │ ② ownership check → 403 RESOURCE_OWNERSHIP_REQUIRED if not own
       │ ③ statusMachine.canTransition('TRAVELER', current, CANCELLED)
       │       false → 409 BOOKING_NOT_CANCELLABLE
       │ ④ UPDATE bookings SET status = CANCELLED
       ▼
200  PublicBooking
```

### Status transition (agency)

`PATCH /bookings/:id/status` (`AGENCY`)

```
BookingService.setStatusAsAgency(id, ownerId, next)
       │ ① findById → 404 BOOKING_NOT_FOUND
       │ ② resolve agency by owner → ensure pkg.agencyId === agency.id
       │       false → 403 RESOURCE_OWNERSHIP_REQUIRED
       │ ③ statusMachine.canTransition('AGENCY', current, next)
       │       false → 409 BOOKING_INVALID_STATUS_TRANSITION
       │ ④ UPDATE bookings SET status = next
       ▼
200  PublicBooking
```

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `BOOKING_STATUS_MODE` | `standard` | `standard` | Picks the IBookingStatusMachine. |
| `BOOKING_REFERENCE_MODE` | `random-hex` | `random-hex` | Picks the IBookingReferenceGenerator. |

Pricing variables live with the package module (`PACKAGE_PRICING_MODE`), since
that is where the math is owned.

Module-internal constants (`constants/booking.constants.ts`):

| Constant | Value | Purpose |
|---|---|---|
| `DEFAULT_CURRENCY` | `INR` | Persisted on every new booking. |
| `REFERENCE_BYTES` | 3 | Bytes of randomness in `TRP-XXXXXX` (~16M values). |
| `DEFAULT_LIMIT` | 10 | Fallback page size for booking lists. |

---

## Extension points

### Add an auto-confirm lifecycle

1. Implement `IBookingStatusMachine` in
   `strategies/auto-confirm-booking-status.machine.ts`:
   ```ts
   initialStatus() { return BookingStatus.CONFIRMED; }
   // and adapt the table accordingly
   ```
2. Add ONE entry to `STATUS_MACHINE_REGISTRY` in `booking.module.ts`:
   ```ts
   const STATUS_MACHINE_REGISTRY = {
     standard:     StandardBookingStatusMachine,
     'auto-confirm': AutoConfirmBookingStatusMachine,   // ← only edit
   };
   ```
3. Update `BookingStatusMachineMode` and set `BOOKING_STATUS_MODE=auto-confirm`.

### Add a date-prefixed reference scheme

1. Implement `IBookingReferenceGenerator` (e.g. `TRP-260510-0142`).
2. Add to `REFERENCE_REGISTRY` and update `BookingReferenceMode`.
3. Set `BOOKING_REFERENCE_MODE=…` in the target environment.

`BookingService.create` calls `referenceGenerator.generate()` already — no
service edit needed.

### Add a new pricing model

Add it to **PackageModule** (`PRICING_REGISTRY`). Booking totals automatically
pick it up because BookingService injects `PACKAGE_PRICING_POLICY` rather than
hard-coding the math.

---

## Data model touchpoints

`Booking` (in `prisma/schema/booking.schema.prisma`):

- **Read**: every field, plus the package + traveler mini-profiles.
- **Write on create**: every field including `reference` (generated) and
  `totalAmount` (snapshotted via the pricing policy).
- **Write on transition**: only `status`.
- **Write on soft-delete**: `deletedAt`.

`Package`:

- **Write on create**: `bookingCount` is incremented via
  `PackageRepository.incrementBookingCount`. Never bump from outside this
  service.

The `package → booking` foreign key uses `onDelete: Restrict` — you cannot
hard-delete a package that has bookings. Soft-delete is the supported
operation.

---

## Complexity & risk

- **Medium-high** complexity — three strategies, a price snapshot, two
  consumers (PackageService for the snapshot read; AgencyService for the
  ownership scope).
- **Highest-risk area**: the price snapshot. `totalAmount` is computed once
  at booking time and never recomputed. Edits to the package's price MUST
  NOT retroactively change a booked total — a quiet recompute would create
  legal exposure.
- **Decimal precision**: `totalAmount` is `Prisma.Decimal`. The mapper
  serialises to string (`.toString()`). Never `Number(totalAmount)` on the
  server.
- **Reference uniqueness** is enforced by the DB `@unique` constraint. With
  the default 3-byte reference and MVP volumes the collision risk is
  negligible; if it ever becomes a concern, swap to a date-prefixed
  generator.
- **Cross-actor transitions**: the status machine differentiates by actor.
  When introducing a new actor (e.g. SUPPORT_AGENT), update the
  `BookingActor` union AND every existing strategy — failing to do so means
  the actor will silently get an empty successor list (and every transition
  will 409).

---

## Inter-module contracts

| Consumer / Producer | Role |
|---|---|
| `PackageService.findById` | Read the package + verify status before booking. |
| `PackageRepository.incrementBookingCount` | Bump the denormalised counter. |
| `PACKAGE_PRICING_POLICY` (from Package) | Compute the price snapshot. |
| `AgencyService.findByOwner` | Resolve the agency for ownership scoping on detail/status routes. |
| Future `Notification` module | Emit events from BookingService (`create`, `setStatusAsAgency`, `cancel`) — never from the repository. |

---

## Adding a new booking field

1. Add the column in `prisma/schema/booking.schema.prisma` and migrate.
2. Decide if it is settable at booking time — if yes, extend
   `CreateBookingDto`.
3. Decide if it is mutable post-creation — if yes, expose via a dedicated
   route (never reuse `setStatus`).
4. Decide if it is public — if yes, extend `PublicBooking` and
   `toPublicBooking()`.
5. Update Swagger decorators and this guide.
