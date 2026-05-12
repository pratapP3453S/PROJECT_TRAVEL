# Subscription Module — Developer Guide

Owns the agency subscription lifecycle and gates package publication.

## Plans

Four canonical plans exist (codes are immutable; price / limits / commission
are mutable so admins can tune them):

| Code | Tier | Active package limit | Cooldown (h) | Default price (₹) | Commission % |
|---|---|---|---|---|---|
| `STARTER` | Small / local | 3 | 240 (10 days) | 299 | 15 |
| `GROWTH` | Growing | 15 | 48 | 999 | 12 |
| `PROFESSIONAL` | Large | unlimited (-1) | 0 | 2,999 | 8 |
| `ENTERPRISE` | Custom | unlimited | 0 | 0 (custom-billed) | negotiated |

Plans are seeded; `isPublic = false` hides ENTERPRISE from the public pricing
page (it's billed manually).

## Lifecycle

```
                 startCheckout(planId)
agency UI  ─────────────────────────────►  POST /subscriptions/checkout
                                                    │
                                                    ▼
                                          PaymentService.createIntent
                                          (purpose=SUBSCRIPTION,
                                           metadata={agencyId, planId})
                                                    │
                                                    ▼
                                  ─── gateway flow (Stripe / Razorpay / mock)
                                                    │
                                                    ▼
                              PaymentService.handleWebhook
                                          │
                                          ▼
                          payment.status = SUCCEEDED
                                          │
            registered SUBSCRIPTION handler ◄────────┘
                                          │
                                          ▼
                       SubscriptionRepository.activateAfterPayment
                       (idempotent: same-plan renewal extends expiresAt;
                        different plan cancels old + inserts new ACTIVE)
```

## Package-publish guard

```
PackageService.create
        │
        ▼
SubscriptionService.guardCanPublish(agencyId)
        │ require ACTIVE subscription
        │   • none           → 402 SUBSCRIPTION_REQUIRED
        │   • PAST_DUE       → 402 SUBSCRIPTION_PAST_DUE
        │ load plan
        │ load activePackageCount + lastPublishedAt
        │ delegate to IPackageQuotaPolicy.assertCanPublish(ctx)
        │   default policy enforces:
        │     • activePackageCount < plan.maxActivePackages
        │     • now - lastPublishedAt >= plan.packageUploadCooldownHours
        ▼
       OK
```

## Monthly deduction

The cron job (see `cron/cron.service.ts`) calls
`SubscriptionService.dueForChargeBefore(now)` to enumerate ACTIVE
subscriptions whose `expiresAt < now`, then enqueues
`SUBSCRIPTION_DEDUCTION` jobs. The processor calls
`SubscriptionService.chargeMonthlyDeduction(sub)`:

| Outcome | What happens |
|---|---|
| Wallet has funds | DEBIT agency wallet → extend `expiresAt` by `plan.durationDays` |
| Insufficient funds | Mark subscription PAST_DUE — package guard now refuses uploads. Next pass retries. |

`WalletService.apply` is idempotent on
`(SUBSCRIPTION, subscription.id, SUBSCRIPTION_CHARGE)` so a job retry never
double-debits.

## Files

| File | Role |
|---|---|
| `subscription.service.ts` | Lifecycle + guard + monthly charge orchestrator. Registers PAYMENT_SUCCEEDED handler at module init. |
| `subscription.repository.ts` | Plans + `AgencySubscription` queries; idempotent `activateAfterPayment`. |
| `subscription.controller.ts` | `/plans`, `/me`, `/checkout`, `DELETE /:id`. |
| `interfaces/package-quota-policy.interface.ts` | OCP contract for "may this agency publish?". |
| `strategies/plan-quota.policy.ts` | Default policy — reads plan limits + cooldown. |
| `subscription.module.ts` | Dynamic module + quota registry. |

## Extension — new quota policy

1. Implement `IPackageQuotaPolicy` in `strategies/<name>.policy.ts`.
2. Add to `QUOTA_REGISTRY` and update `PackageQuotaPolicyMode` union.
3. Set `PACKAGE_QUOTA_MODE=<name>` in env.

## Risk notes

- **Single ACTIVE row invariant** is enforced by `@@unique([agencyId, status])`.
  Don't relax it without rewriting the activation logic — many flows assume
  there is at most one ACTIVE per agency.
- **Plan price changes** affect only NEW renewals. Already-charged cycles
  are not retroactively reconciled (the wallet ledger is the audit trail).
- **PAST_DUE → ACTIVE** happens on the next successful charge (the cron
  re-tries automatically). No manual override is required.
