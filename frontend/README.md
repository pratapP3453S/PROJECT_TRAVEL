# TripKar Frontend

Next.js 15 (App Router) + Tailwind v4 + shadcn-style components + Redux Toolkit + RTK Query.

## Stack
- **Framework**: Next.js 15 (App Router, React 19)
- **Styling**: Tailwind CSS v4 (CSS-first config in `globals.css`)
- **Components**: shadcn/ui-pattern primitives in `src/components/ui/`
- **State / data**: Redux Toolkit slices + RTK Query (one root API, feature `injectEndpoints`)
- **Forms**: React Hook Form + Zod
- **Animation**: Framer Motion
- **Icons**: lucide-react

## Folder structure

```
src/
  app/                       # Next.js App Router
    (auth)/                  # /login, /register, /verify-email,
                             # /forgot-password, /reset-password,
                             # /login/2fa
    (app)/                   # signed-in surface (Header layout)
      feed/
      packages/[slug]/
      bookings/
      profile/[username]/
      agency/                # dashboard, onboarding, packages, documents
      admin/                 # dashboard, agencies queue
      settings/security/     # 2FA toggle
    page.tsx                 # marketing landing
    layout.tsx               # root layout — StoreProvider + Toaster
  components/
    ui/                      # button, input, card, avatar, badge, toaster, …
    layout/                  # Header, Container, AuthGate, RoleGate
  features/                  # feature-based modules
    auth/
      auth.api.ts            # RTK Query endpoints
      auth.slice.ts          # Redux slice (user, accessToken, pending2FA)
      schemas.ts             # Zod schemas (one source of truth per form)
      types.ts               # wire shapes + isTwoFactorChallenge guard
      hooks/useCurrentUser.ts
      components/            # LoginForm, RegisterForm, OtpField,
                             # VerifyEmailForm, ForgotPasswordForm,
                             # ResetPasswordForm, TwoFactorChallengeForm
      docs/README.md         # per-feature developer guide
    admin/                   # admin dashboard + moderation API + types + docs
    agency/                  # types include AgencyDocument; API includes
                             # owner-side upload + admin-side review;
                             # components/AgencyDocumentsPanel, DocumentStatusBadge
    posts/  follows/  packages/  bookings/  reviews/
    ui/                      # cross-cutting UI slice (toasts)
  store/
    api/                     # RTK Query root + baseQuery (envelope, JWT refresh, idempotency)
    store.ts                 # configureStore + types
    StoreProvider.tsx        # client provider, hydrates auth from localStorage
    hooks.ts                 # typed useAppDispatch / useAppSelector
  lib/
    utils.ts                 # cn, formatINR, timeAgo, initials
    storage.ts               # token storage helpers
    toast.ts                 # toast facade (Redux-backed)
    types/api.ts             # backend response envelope types
```

## Auth & onboarding flows wired

| Flow | Pages | Endpoints |
| --- | --- | --- |
| Sign up (Traveler / Agency) | `/register` → `/verify-email` | `POST /auth/register`, `POST /auth/verify-email` |
| Sign in | `/login` | `POST /auth/login` (returns `AuthResponse` OR `TwoFactorChallenge`) |
| 2FA challenge | `/login/2fa` | `POST /auth/2fa/verify` |
| Email verification | `/verify-email` | `POST /auth/verify-email`, `POST /auth/verify-email/resend` |
| Password recovery | `/forgot-password` → `/reset-password` | `POST /auth/forgot-password`, `POST /auth/reset-password` |
| 2FA toggle | `/settings/security` | `POST /auth/2fa/enable`, `POST /auth/2fa/disable` |
| Agency onboarding | `/agency/onboarding` → `/agency/documents` | `POST /agencies`, `POST /agencies/me/documents` |
| Admin moderation | `/admin`, `/admin/agencies` | `GET /admin/dashboard`, pending list + approve/reject |

## Money pipeline

| Flow | Pages | Endpoints |
| --- | --- | --- |
| Pricing + checkout (agency) | `/agency/subscription` → `/payments/checkout/[id]` | `GET /subscriptions/plans`, `POST /subscriptions/checkout`, `POST /payments/test/webhook` (mock) / verify (real) |
| Traveler wallet | `/wallet` | `GET /wallet/me`, `GET /wallet/me/transactions` |
| Agency wallet | `/agency/wallet` | `GET /wallet/agency`, `GET /wallet/agency/transactions` |
| Platform wallet (admin) | `/admin/wallet` | `GET /wallet/platform`, `GET /wallet/platform/transactions` |
| Queues + manual cron triggers (admin) | `/admin/queues` | `GET /admin/queues/status`, `GET /admin/queues/failed`, `POST /admin/queues/:queue/retry/:jobId`, `POST /admin/jobs/test/*` |

The checkout page branches on `payment.provider`:
- **MOCK** — renders the gateway-agnostic UI; "Pay" hits `/payments/test/webhook` and the page polls until success.
- **STRIPE / RAZORPAY** — render placeholder cards documenting where Stripe Elements / Razorpay Checkout JS would mount; the verify round-trip is identical.

Switch the active provider by setting `PAYMENT_PROVIDER_MODE` on the backend (`mock` / `stripe` / `razorpay`).

## Themes

Three themes live as `[data-theme]` CSS-variable blocks in `src/app/globals.css`:
- `light` (default), `creamy` (warm off-white), `dark` (slate + indigo).

The toggle lives in the header (`<ThemeToggle/>`); choices persist via `localStorage`. The pre-hydration script in `app/layout.tsx` applies the chosen theme before paint to avoid the flash. Add a fourth theme = one CSS block + one entry in `src/lib/themes.ts`.

## Backend contract this app expects
- API base URL via `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:5001/api/v1`)
- Bearer JWT auth (`Authorization: Bearer <accessToken>`)
- Standard response envelope `{ success, statusCode, message, data, meta? }` — unwrapped
  automatically by `src/store/api/baseQuery.ts`
- `POST /auth/refresh` for refresh-token rotation; one shared in-flight refresh
- Optional `Idempotency-Key` header on every mutation (auto-generated)

## Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

The backend must be running at the URL set in `NEXT_PUBLIC_API_URL`.

## Key flows wired in MVP

| Flow | Pages | Endpoints |
| --- | --- | --- |
| Sign in / sign up (Traveler or Agency) | `/login`, `/register` | `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh` |
| Travel feed (public + Following) | `/feed` | `GET /posts/feed`, `GET /posts/timeline`, `POST /posts`, like/unlike |
| Profile + posts + follow | `/profile/[username]` | `GET /users/me`, `GET /posts/users/:id`, `POST/DELETE /users/:id/follow` |
| Browse packages | `/packages` | `GET /packages` (with search/filters) |
| Package detail + booking | `/packages/[slug]` | `GET /packages/slug/:slug`, `POST /bookings` |
| My bookings | `/bookings` | `GET /bookings/mine`, `DELETE /bookings/:id` |
| Agency dashboard | `/agency` | `GET /agencies/me`, `GET /packages/mine`, `GET /bookings/agency` |
| Agency onboarding | `/agency/onboarding` | `POST /agencies` |
| Create package | `/agency/packages/new` | `POST /packages` |

## Adding a new feature module

1. `src/features/<name>/types.ts` — domain types
2. `src/features/<name>/<name>.api.ts` — `api.injectEndpoints({...})`
3. `src/features/<name>/components/...` — feature components
4. Page in `src/app/(app)/<route>/page.tsx`

The root API (`src/store/api/api.ts`) already lists every tag type — add one if your feature
needs cache invalidation across modules.
