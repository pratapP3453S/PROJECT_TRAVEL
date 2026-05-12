# Auth Feature — Frontend Guide

Owns sign-up / sign-in / verification / password recovery / 2FA on the client.
Mirrors the backend's `/auth` module endpoint-by-endpoint.

## Folder layout

```
features/auth/
  auth.api.ts        — RTK Query endpoints (single source of API truth)
  auth.slice.ts      — Redux state: user, accessToken, pendingTwoFactor
  schemas.ts         — Zod schemas (used by every form)
  types.ts           — wire-shape types + isTwoFactorChallenge guard
  components/        — LoginForm, RegisterForm, OtpForm, …
  hooks/             — useCurrentUser, …
  docs/README.md     — you are here
```

## State machine — login → 2FA → tokens

```
                    ┌──────────────┐
   POST /auth/login │              │ result is AuthResponse
   ─────────────────►   useLogin   ├─────────► tokens stored
                    │   Mutation   │           authActions.signedIn
                    └──────┬───────┘
                           │ result is TwoFactorChallenge
                           ▼
                authActions.twoFactorChallengeIssued
                           │
                router.push('/login/2fa')
                           │
                           ▼
              ┌──────────────────────────┐
   POST /auth │ useVerifyTwoFactorLogin  │ tokens stored
   /2fa/verify│        Mutation           ├─────────► authActions.signedIn
              └──────────────────────────┘
```

`isTwoFactorChallenge(result)` is the type guard call sites use to branch.

## Adding a new auth endpoint

1. Add the request/response shape to `types.ts`.
2. Add the schema to `schemas.ts` (if there's a form).
3. Add the endpoint to `auth.api.ts` via `injectEndpoints`. Side-effects
   (token storage, slice updates) live in `onQueryStarted`.
4. Add the form/component under `components/`.
5. Wire the route page under `src/app/(auth)/...`.

Never call `fetch` directly — the RTK Query base query handles envelope
unwrapping, JWT refresh, idempotency keys, and error normalisation.
