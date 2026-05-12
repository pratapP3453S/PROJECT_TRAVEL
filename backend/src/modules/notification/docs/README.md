# Notification Module — Developer Guide

The notification module owns **outbound user-facing messages** — currently
email (verification OTPs, password-reset OTPs, 2FA OTPs, agency lifecycle
updates). Two orthogonal concerns are externalised as strategies:

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Delivery channel | `NOTIFICATION_CHANNEL` | `ConsoleNotificationChannel` | `NOTIFICATION_CHANNEL_MODE` |
| Template rendering | `EMAIL_RENDERER` | `InlineTemplateEmailRenderer` | `EMAIL_RENDERER_MODE` |

The console channel is the default so every auth flow works end-to-end on a
fresh checkout without SMTP credentials. Adding a real provider (SES, SMTP)
is a strategy class plus one registry entry — `NotificationService` and every
consumer stay untouched.

The module is `@Global` because notifications are cross-cutting: auth, agency,
admin, and future booking events all consume it.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│ Consumers (auth.service, agency.service, admin.service, …)           │
│   notificationService.sendEmailVerificationOtp({ to, otp, … })       │
└────────────────────────┬─────────────────────────────────────────────┘
                         │
        ┌────────────────▼────────────────┐
        │ NotificationService             │
        │  • Routes typed helper → template│
        │  • Calls IEmailRenderer.render   │
        │  • Calls INotificationChannel.send│
        └─────────┬───────────────┬───────┘
                  │               │
         ┌────────▼───────┐  ┌────▼─────────────────────────┐
         │ IEmailRenderer │  │ INotificationChannel         │
         │ inline-template│  │ console (default)            │
         │ (default)      │  │ smtp / ses (future)          │
         └────────────────┘  └──────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `notification.service.ts` | `NotificationService` | Typed facade — one method per email kind. |
| `interfaces/notification-channel.interface.ts` | `INotificationChannel`, `NotificationMessage` | OCP contract for the delivery side. |
| `interfaces/email-renderer.interface.ts` | `IEmailRenderer`, `EmailTemplateKey`, `RenderedEmail` | OCP contract for templating. |
| `strategies/console-notification.channel.ts` | `ConsoleNotificationChannel` | Default — logs the email to stdout. |
| `strategies/inline-template-email.renderer.ts` | `InlineTemplateEmailRenderer` | Default — TS-functions per template. |
| `notification.module.ts` | `NotificationModule` | `@Global` dynamic module + two registries. |
| `constants/notification.constants.ts` | DI tokens, defaults | Symbols + product name. |

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `NOTIFICATION_CHANNEL_MODE` | `console` | `console` *(smtp / ses are reserved registry slots)* | Picks the INotificationChannel. |
| `EMAIL_RENDERER_MODE` | `inline-template` | `inline-template` | Picks the IEmailRenderer. |

---

## How consumers use it

Every helper is typed so the variable bag for each template is enforced at
the call site:

```ts
constructor(private readonly notifications: NotificationService) {}

await this.notifications.sendEmailVerificationOtp({
  to: user.email,
  firstName: user.firstName,
  otp: '482917',
  ttlMinutes: 10,
});
```

Never call `notifications.dispatch(...)` directly from outside this module —
the typed helpers exist precisely so adding a new template is an opt-in
contract change, not a surprise mismatch in vars.

---

## Extension points

### Add a new email template

1. Add the key to the `EmailTemplateKey` union in
   `interfaces/email-renderer.interface.ts`.
2. Add the case in `InlineTemplateEmailRenderer.render` — the `default`
   branch's `never` guard makes a missing case a compile error.
3. Add a typed helper on `NotificationService` (e.g. `sendBookingConfirmed`).
4. Document the variable bag in this README.

### Add a real delivery channel (SES, SMTP, …)

1. Implement `INotificationChannel` in
   `strategies/ses-notification.channel.ts`. Read provider credentials from
   `ConfigService`; throw at construction if any are missing (fail-fast).
2. Add ONE entry to `CHANNEL_REGISTRY`:
   ```ts
   const CHANNEL_REGISTRY = {
     console: ConsoleNotificationChannel,
     ses:     SesNotificationChannel,   // ← only edit
   };
   ```
3. Set `NOTIFICATION_CHANNEL_MODE=ses` in the target environment.

### Move templates to a real engine (MJML, react-email)

1. Implement `IEmailRenderer` (e.g. `MjmlEmailRenderer`).
2. Add to `RENDERER_REGISTRY`, update `EmailRendererMode`.

`NotificationService` and every typed helper stay untouched.

---

## Failure semantics

`NotificationService.dispatch` re-throws on channel failure. The right policy
is contextual:

- **Verify-email / 2FA** — the user is actively waiting; surface a 503 so
  they can retry.
- **Password reset** — return 200 to the client even if delivery failed,
  to avoid leaking whether the email exists. The caller swallows the error
  *intentionally* in that case (the swallow lives at the call site, not here).

---

## Risk notes

- The console channel writes the OTP to **server logs**. Never enable it in
  any environment whose logs are visible to unauthorised viewers (most
  staging environments included). The `NotificationModule.forRoot()` validation
  fails fast if you set an unknown channel — but it cannot stop you from
  *deploying with the default*. CI should assert
  `NOTIFICATION_CHANNEL_MODE !== 'console'` for production environments.
- Email rendering is synchronous + pure. Do not perform I/O inside a renderer
  case — fetching a template asset belongs in the renderer's constructor,
  not in `render`.
- The `@Global` decorator is deliberate. If a future need calls for module
  isolation, drop the global flag and add `NotificationModule` to each
  consumer's `imports`.
