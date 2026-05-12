# Payment Module — Developer Guide

The payment module is the **single integration point** for charging money.
Subscription, wallet top-up, and (future) booking checkouts all go through
`PaymentService.createIntent` — they never speak to a gateway directly.

| Strategy axis | Token | Default impl | Env switch |
|---|---|---|---|
| Active gateway (new intents) | `PAYMENT_PROVIDER` | `MockPaymentProvider` | `PAYMENT_PROVIDER_MODE` |
| Webhook router (all gateways) | `PAYMENT_PROVIDER_REGISTRY` | All three impls | n/a |

The mock provider is the default so the entire money pipeline works
end-to-end on a fresh checkout — no Stripe / Razorpay accounts required.
Production swap is one env value; consumer code stays untouched.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│ Consumers (subscription / wallet / booking)                          │
│   const { intent } = await paymentService.createIntent({ … });       │
│   // FE launches the gateway flow with `intent.providerRef` etc.     │
└────────────────────────┬─────────────────────────────────────────────┘
                         │
   ┌─────────────────────▼──────────────────────────────────────────┐
   │ PaymentService                                                 │
   │  • createIntent: persist Payment row → call active provider    │
   │  • verify:       FE-side optimistic confirmation               │
   │  • handleWebhook: routes to provider impl by code              │
   │  • on(SUCCEEDED): dispatches purpose handler                   │
   │       (subscription / wallet register one each at boot)        │
   └────┬────────────────────────────────────┬──────────────────────┘
        │                                    │
   ┌────▼─────────────────────┐    ┌─────────▼───────────────────┐
   │ PAYMENT_PROVIDER          │    │ PAYMENT_PROVIDER_REGISTRY  │
   │ (active impl)             │    │ Map<code, impl>            │
   │ ── createIntent           │    │ ── webhook dispatch        │
   │ ── verify                 │    │                            │
   └──────────────────────────┘    └────────────────────────────┘
                          │
   ┌──────────────────────▼─────────────────────────────────────────┐
   │ Concrete providers (interface IPaymentProvider)                │
   │   MockPaymentProvider     — synthetic; default; SDK-free       │
   │   StripePaymentProvider   — lazy-loads `stripe` SDK            │
   │   RazorpayPaymentProvider — lazy-loads `razorpay` SDK; UPI ✔  │
   └────────────────────────────────────────────────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `payment.service.ts` | `PaymentService` | Lifecycle orchestration + post-success handler dispatch. |
| `payment.repository.ts` | `PaymentRepository` | Append-only row access; status transitions. |
| `payment.controller.ts` | `PaymentController` | `verify`, `webhook/:provider`, `test/webhook`, `:id`. |
| `interfaces/payment-provider.interface.ts` | `IPaymentProvider`, intent / verify / webhook IO types | OCP contract. |
| `strategies/mock-payment.provider.ts` | `MockPaymentProvider` | Default — happy/sad simulation via test endpoint. |
| `strategies/stripe-payment.provider.ts` | `StripePaymentProvider` | Production-shaped Stripe; lazy SDK init. |
| `strategies/razorpay-payment.provider.ts` | `RazorpayPaymentProvider` | Production-shaped Razorpay (UPI / cards / netbanking / wallet). |
| `payment.module.ts` | `PaymentModule` | `@Global` dynamic module + active token + multi-provider registry. |
| `dto/test-webhook.dto.ts` | `MockWebhookDto`, `VerifyPaymentDto` | Request shapes. |
| `constants/payment.constants.ts` | DI tokens, defaults | Symbols + currency. |

---

## Lifecycle

```
PaymentService.createIntent(...)
       │
       ├─▶ INSERT Payment(status=PENDING, providerRef=null)
       │
       ├─▶ provider.createIntent(...)            // gateway round-trip
       │
       └─▶ UPDATE Payment.providerRef            // returned to caller


    ── (FE launches gateway checkout) ──


PaymentService.verify(paymentId, payload)         // optional, FE-driven
       │
       └─▶ provider.verify → applyOutcome
                                │
                                └─ when SUCCEEDED & beforeStatus !== SUCCEEDED
                                   ⇒ invoke registered purpose handler
                                       (subscription activation /
                                        wallet credit / booking confirmation)


PaymentService.handleWebhook(provider, raw, sig)  // gateway → server
       │
       └─▶ provider.handleWebhook → applyOutcome  // same path; idempotent
```

The webhook is **always** the source of truth. Verify exists so the FE can
show instant confirmation after a checkout redirect; the webhook will reach
the same conclusion shortly after.

---

## Configuration

| Variable | Default | Allowed | Purpose |
|---|---|---|---|
| `PAYMENT_PROVIDER_MODE` | `mock` | `mock`, `stripe`, `razorpay` | Picks the active provider. |
| `STRIPE_SECRET_KEY` | — | `sk_…` | Required when mode=stripe. |
| `STRIPE_PUBLISHABLE_KEY` | — | `pk_…` | Sent to FE for Elements. |
| `STRIPE_WEBHOOK_SECRET` | — | `whsec_…` | Webhook signature secret. |
| `RAZORPAY_KEY_ID` | — | `rzp_…` | Required when mode=razorpay. |
| `RAZORPAY_KEY_SECRET` | — | secret | Server-side. |
| `RAZORPAY_WEBHOOK_SECRET` | — | secret | Webhook signature secret. |

The Stripe / Razorpay SDKs are lazy-loaded in their adapter classes — the
`require(...)` call only fires when `client()` is first invoked. So even
when `mode=mock` the alternate providers are bound (for webhook routing)
without instantiating their SDK clients.

---

## Post-success handler pattern

To avoid a circular dependency (PaymentModule ↔ SubscriptionModule ↔
WalletModule), purpose handlers are registered at runtime:

```ts
// in subscription module bootstrap
paymentService.onSucceeded(PaymentPurpose.SUBSCRIPTION, async (payment) => {
  await this.subscriptionService.activateAfterPayment(payment.referenceId);
});

// in wallet module bootstrap
paymentService.onSucceeded(PaymentPurpose.WALLET_TOPUP, async (payment) => {
  await this.walletService.creditTopup(payment);
});
```

`PaymentService.applyOutcome` invokes the matching handler exactly once on
the PENDING → SUCCEEDED transition. Handler failure is logged loudly but
**does not** roll the payment back: the gateway has the user's money, on-call
must reconcile.

---

## Extension — add a new gateway

1. Implement `IPaymentProvider` in `strategies/<name>-payment.provider.ts`.
   - `createIntent`, `verify`, `handleWebhook` are required.
   - Return supported methods so the FE checkout renders the right chips.
2. Add the class to `PROVIDER_CLASSES` in `payment.module.ts`.
3. Map an env value to the class in `ACTIVE_REGISTRY`.
4. Add a webhook secret env var to the docs above.

`PaymentService` and every consumer stay untouched — that is the
closed-for-modification half of OCP.

---

## Testing flows (mock provider)

1. Sign in as an admin (mock-provider only).
2. Trigger a subscription checkout. Note the returned `payment.id` and `intent.providerRef`.
3. POST `/payments/test/webhook` with `{ paymentId, simulate: 'success' }` —
   the registered subscription handler activates the agency subscription.
4. To exercise the failure branch: `simulate: 'fail'` flips the row to FAILED
   and the handler is NOT invoked.

---

## Risk notes

- **Webhook idempotency**: `applyOutcome` short-circuits when the payment is
  already SUCCEEDED. If you change a handler to be non-idempotent, this
  guard is your only line of defence.
- **Currency**: Stripe / Razorpay both use minor units (paise / cents). The
  adapters convert at the boundary so consumers always think in major units.
- **`automatic_payment_methods`** (Stripe) presents whatever methods Stripe
  has enabled for the account — `supportedMethods()` is best-effort.
- **Test-webhook gating**: `POST /payments/test/webhook` requires ADMIN.
  Even so, when promoting to production set `PAYMENT_PROVIDER_MODE` to
  `stripe` / `razorpay` so the test handler refuses MOCK paymentIds (no
  matching row exists).
