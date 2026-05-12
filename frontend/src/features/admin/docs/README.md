# Admin Feature — Frontend Guide

Back-office surface for ADMIN / SUPER_ADMIN roles. Mirrors the backend's
`/admin` controller endpoint-by-endpoint.

## Folder layout

```
features/admin/
  admin.api.ts       — RTK Query: dashboard + pending-agency moderation
  types.ts           — AdminDashboardSummary, PendingAgency
  docs/README.md     — you are here
```

Pages:
- `/admin`           → dashboard summary
- `/admin/agencies`  → pending verification queue + approve/reject

Both pages are wrapped in `<AuthGate>` + `<RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>`
so non-admins see "no permission" instead of an empty data screen.

## Server contract (recap)

| Endpoint | Returns | Notes |
|---|---|---|
| `GET /admin/dashboard` | `AdminDashboardSummary` | 7 parallel `COUNT(*)` |
| `GET /admin/agencies/pending` | `Paginated<PendingAgency>` | FIFO order |
| `POST /admin/agencies/:id/approve` | `null` | Notifies owner via NotificationService |
| `POST /admin/agencies/:id/reject` | `null` | `{ reason? }` body; reason emailed verbatim |

Document review (approve/reject individual docs) lives in the agency feature
because the controller route is `PATCH /agencies/documents/:id/review` —
keep the API call near the agency types/components, not duplicated here.

## Extension

When sub-admin specialisations land (PACKAGE_ADMIN, FINANCE_ADMIN, …):

1. Extend the `Role` union in `features/auth/types.ts`.
2. Add per-page `RoleGate` arrays for finer-grained pages.
3. The backend gates the routes — the frontend RoleGate is defence-in-depth,
   never the primary check.
