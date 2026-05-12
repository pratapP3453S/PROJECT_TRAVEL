# Admin Module — Developer Guide

Back-office surface for `ADMIN` and `SUPER_ADMIN` roles. Today it ships a
dashboard summary and the agency moderation queue; sub-admin specialisations
(`PACKAGE_ADMIN`, `AGENCY_ADMIN`, `FINANCE_ADMIN`, …) land later by extending
the controller's role gates and introducing an `IAdminPermissionStrategy` —
never by inlining permission checks in handlers.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│ AdminController  (gated: Roles(ADMIN, SUPER_ADMIN))                  │
│   GET  /admin/dashboard                  dashboard()                 │
│   GET  /admin/agencies/pending           pendingAgencies()           │
│   POST /admin/agencies/:id/approve       approveAgency()             │
│   POST /admin/agencies/:id/reject        rejectAgency()              │
└──────────────┬───────────────────────────────────────────────────────┘
               │
   ┌───────────▼─────────────────────────────────────────────────────┐
   │ AdminService                                                    │
   │  • dashboardSummary()  → 7 parallel COUNT(*) queries            │
   │  • pendingAgencies()   → FIFO list of PENDING_VERIFICATION rows │
   │  • approveAgency()     → AgencyService.setStatus(VERIFIED)      │
   │                          + sendAgencyVerified email             │
   │  • rejectAgency()      → AgencyService.setStatus(REJECTED)      │
   │                          + sendAgencyRejected(reason) email     │
   └────────────┬───────────────────────────────────┬────────────────┘
                │                                   │
   ┌────────────▼──────────────┐    ┌───────────────▼──────────────┐
   │ AgencyService             │    │ NotificationService          │
   │ (verification policy IS   │    │ (console / smtp / ses)       │
   │  the source of truth on   │    │                              │
   │  legal transitions)       │    │                              │
   └───────────────────────────┘    └──────────────────────────────┘
```

---

## Class catalogue

| File | Class | Role |
|---|---|---|
| `admin.controller.ts` | `AdminController` | HTTP boundary; class-scoped `@Roles(ADMIN, SUPER_ADMIN)`. |
| `admin.service.ts` | `AdminService` | Dashboard reads + approve/reject orchestration. |
| `admin.module.ts` | `AdminModule` | Imports `AgencyModule.forRoot()`; consumes the global NotificationModule. |
| `dto/reject-agency.dto.ts` | `RejectAgencyDto` | Reason payload (forwarded verbatim in the rejection email). |

---

## Inter-module contracts

- **AgencyService.setStatus** — actual status transition. The verification
  policy's transition table decides legality (manual policy refuses
  `PENDING → REJECTED → VERIFIED` direct hops; admin must move through
  `PENDING_VERIFICATION` again). Never bypass this.
- **NotificationService.sendAgencyVerified / sendAgencyRejected** — emails
  are best-effort. Failures are logged, not re-thrown — the moderation
  decision is already persisted before the email is attempted.

---

## Extension: sub-admin types

When the spec calls for `PACKAGE_ADMIN`, `FINANCE_ADMIN`, etc.:

1. Add the values to the Prisma `Role` enum + migrate.
2. Implement `IAdminPermissionStrategy` (new file under `interfaces/`) with a
   single `assertCanReviewAgency(actorRole, agency)` method. Wire via DI.
3. Replace the class-level `@Roles(...)` with per-route gates that call into
   the strategy.

`AdminService` and `AdminController` keep their current shape — the
permission check moves into the strategy.
