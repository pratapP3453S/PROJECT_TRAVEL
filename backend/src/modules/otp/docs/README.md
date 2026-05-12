# OTP Module — Developer Guide

The OTP module owns **short-lived one-time codes** used by the authentication
flows: email verification, password reset, and 2FA login. Two strategy axes:

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Storage | `OTP_STORE` | `InMemoryOtpStore` | `OTP_STORE_MODE` |
| Code shape | `OTP_GENERATOR` | `Numeric6Generator` | `OTP_GENERATOR_MODE` |

The in-memory store is the default so the auth pipeline works on a fresh
checkout with no Redis. Production deployments swap to `RedisOtpStore` (a
reserved registry slot) so OTPs survive restarts and replicas share state.

`@Global` because OTPs are cross-cutting (auth today; agency-doc 2FA, admin
elevation tomorrow).

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│ AuthService (or any consumer)                                      │
│   const { code, ttlMinutes } = await otpService.issue(             │
│     OtpPurpose.EMAIL_VERIFICATION, user.email);                    │
│   await notificationService.sendEmailVerificationOtp({ …code… });  │
│                                                                    │
│   // …user submits code…                                           │
│   await otpService.verify(                                         │
│     OtpPurpose.EMAIL_VERIFICATION, user.email, dto.code);          │
└──────────────┬─────────────────────────────────────────────────────┘
               │
   ┌───────────▼───────────────────────────────────────────────────┐
   │ OtpService                                                    │
   │  • issue(): throttle → generate → bcrypt-hash → store         │
   │  • verify(): bcrypt-compare → consume on success / decrement  │
   │             attempts on failure / delete when exhausted       │
   │  • clear(): explicit invalidation                             │
   └─────────┬─────────────────────────────────┬───────────────────┘
             │                                 │
   ┌─────────▼──────────┐         ┌────────────▼─────────────┐
   │ IOtpStore          │         │ IOtpGenerator            │
   │ in-memory (default)│         │ numeric-6 (default)      │
   │ redis (planned)    │         │ numeric-4 (alt)          │
   └────────────────────┘         └──────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `otp.service.ts` | `OtpService`, `IssuedOtp` | Facade: issue / verify / clear with throttling + attempt limit. |
| `interfaces/otp-store.interface.ts` | `IOtpStore`, `StoredOtp` | OCP contract for persistence. |
| `interfaces/otp-generator.interface.ts` | `IOtpGenerator` | OCP contract for code shape. |
| `strategies/in-memory-otp.store.ts` | `InMemoryOtpStore` | Default — single-process Map; lazy expiry sweep. |
| `strategies/numeric-otp.generator.ts` | `Numeric6Generator`, `Numeric4Generator` | Default + alt code shapes. |
| `otp.module.ts` | `OtpModule` | `@Global` dynamic module + two registries. |
| `constants/otp.constants.ts` | DI tokens, defaults | TTL, attempt budget, throttle window. |

---

## Defaults

| Constant | Value | Rationale |
|---|---|---|
| `TTL_SECONDS` | 600 (10 min) | Auth-flow standard; long enough for legitimate users, short enough to bound abuse. |
| `MAX_ATTEMPTS` | 5 | Brute-force guard. Hits zero → record self-deletes. |
| `THROTTLE_SECONDS` | 60 | Anti-flood between successive `issue` calls for the same (purpose, identifier). |
| `HASH_ROUNDS` | 8 | bcrypt cost — short-lived secret, modest cost; 100ms-ish on commodity CPUs. |

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `OTP_STORE_MODE` | `in-memory` | `in-memory` *(`redis` reserved)* | Picks the IOtpStore. |
| `OTP_GENERATOR_MODE` | `numeric-6` | `numeric-6`, `numeric-4` | Picks the IOtpGenerator. |

---

## Usage pattern (canonical)

```ts
constructor(
  private readonly otpService: OtpService,
  private readonly notifications: NotificationService,
) {}

// Issue
const otp = await this.otpService.issue(OtpPurpose.EMAIL_VERIFICATION, user.email);
await this.notifications.sendEmailVerificationOtp({
  to: user.email,
  firstName: user.firstName,
  otp: otp.code,
  ttlMinutes: otp.ttlMinutes,
});

// Verify
await this.otpService.verify(OtpPurpose.EMAIL_VERIFICATION, user.email, dto.code);
await this.userRepository.markEmailVerified(user.id);
```

---

## Extension points

### Add Redis-backed storage

1. Implement `IOtpStore` in `strategies/redis-otp.store.ts`. Use `EXPIRE` for
   TTL so expiry is enforced server-side. Match the in-memory key shape
   (`${purpose}:${identifier.toLowerCase()}`).
2. Add ONE entry to `STORE_REGISTRY` in `otp.module.ts`.
3. Set `OTP_STORE_MODE=redis` in the target environment.

`OtpService` and every consumer stay untouched.

### Add a TOTP / authenticator-app generator

1. Implement `IOtpGenerator` (note: a TOTP variant ALSO needs a paired store
   change because the secret lives on the user, not in the OTP store —
   that's a bigger refactor; consider it a new module rather than a strategy).

---

## Failure semantics & security

- `verify` returns the same error (`OTP_INVALID`) for "no record",
  "expired record", and "wrong code". An attacker cannot distinguish them
  via the API surface — the OTP code itself is the only secret.
- `attemptsRemaining` is the brute-force ceiling. The 5-strikes default
  bounds an online attack at ~10⁶ / 5 ≈ 200,000 issuance cycles to enumerate
  a 6-digit code — combined with the throttle, that is years of effort.
- `THROTTLE_SECONDS=60` means a "resend" button must be debounced client-
  side OR the user sees an `OTP_THROTTLED` 429 after the first click. The
  frontend renders the error verbatim; the message includes a `retryAfter`
  hint in the `details` field.
- The console notification adapter writes the OTP to **server logs**. Never
  enable it in environments whose logs are visible to unauthorised viewers.

---

## Risk notes

- `InMemoryOtpStore` is process-local. With multiple Node replicas the user's
  OTP works on the replica that issued it but not the others — switch to
  Redis before going multi-replica.
- Records expire lazily on read. A long-idle record stays in memory until
  the next `get` for that key. At MVP scale this is invisible; at scale,
  the Redis store solves it via native TTL.
- `bcrypt.hash(code, 8)` is roughly 100ms. On a single-core dev box the
  request path adds that latency to `issue`. If you swap to a higher-volume
  generator (TOTP rotation), consider HMAC over bcrypt for the verify path.
