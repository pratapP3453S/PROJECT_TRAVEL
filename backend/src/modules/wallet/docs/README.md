# Wallet Module — Developer Guide

The wallet module is a **ledger**. Every credit / debit inserts exactly one
immutable journal row. The `wallets.balance` column is a **cached snapshot**
kept in sync inside the same Prisma `$transaction` as the journal insert —
drift is mathematically impossible unless the DB rolls back mid-call.

| Concept | Where it lives |
|---|---|
| Cached balance | `wallets.balance` (Decimal) |
| Journal | `wallet_transactions` (immutable, signed amount, balanceAfter snapshot) |
| Mutations | `WalletService.apply / credit / debit` only |
| Reads | `WalletController` (read-only) + `WalletService.getFor` |
| Reconciliation | `WalletService.reconcile(walletId)` — should always be a no-op |

There is exactly **one platform wallet** (`ownerType=PLATFORM`,
`ownerId='platform'`) created lazily at module init. Every commission
collected lands here.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│ Domain mutations (subscription / payment / booking)                  │
│   walletService.credit(AGENCY, agencyId, { amount, category, ref })  │
└──────────────────┬───────────────────────────────────────────────────┘
                   │
   ┌───────────────▼─────────────────────────────────────────────────┐
   │ WalletService.apply                                             │
   │   $transaction:                                                 │
   │     1. UPSERT wallet                                            │
   │     2. (idempotency probe via referenceType/Id + category)      │
   │     3. compute next balance — debits guarded ≥ 0                │
   │     4. INSERT wallet_transaction (signed amount + snapshot)     │
   │     5. UPDATE wallets.balance                                   │
   └───────────────┬───────────────────────────────────────┬─────────┘
                   │                                       │
        ┌──────────▼──────────┐                ┌───────────▼──────────┐
        │ wallets             │                │ wallet_transactions  │
        │ (cached balance)    │                │ (immutable journal)  │
        └─────────────────────┘                └──────────────────────┘
```

---

## Class catalogue

| File | Class / Interface | Role |
|---|---|---|
| `wallet.service.ts` | `WalletService`, `MoveInput` | Owns every credit / debit; idempotent; bounded. |
| `wallet.repository.ts` | `WalletRepository` | `ensure`, `findFor`, paginated `listTransactions`. |
| `wallet.controller.ts` | `WalletController` | Read-only — `/wallet/me`, `/wallet/agency`, `/wallet/platform`. |
| `interfaces/wallet.interface.ts` | `PublicWallet`, `PublicWalletTransaction`, mappers | Wire shapes (Decimal → string). |
| `wallet.module.ts` | `WalletModule` | `@Global`. |
| `constants/wallet.constants.ts` | `PLATFORM_WALLET_OWNER_ID`, defaults | Sentinel + page size. |

---

## Idempotency

Every credit / debit accepts an optional `referenceType` + `referenceId`. When
both are supplied, `apply()` checks if a transaction with that triple
(reference + category) already exists on the wallet and short-circuits.

This is what makes the BullMQ "credit booking payout" job safe to retry:
queue retries with the same `(BOOKING, bookingId, BOOKING_PAYOUT)` triple
either no-op (already credited) or credit exactly once.

---

## Mutation categories (`WalletTransactionCategory`)

| Category | Producer | Notes |
|---|---|---|
| `BOOKING_PAYOUT` | BookingService → wallet-queue | Agency receives package amount minus platform fee. |
| `BOOKING_PAYMENT` | (future) booking-via-wallet flow | Traveler pays from balance instead of card. |
| `PLATFORM_FEE` | BookingService → wallet-queue | Same job as `BOOKING_PAYOUT`; credits platform wallet. |
| `SUBSCRIPTION_CHARGE` | SubscriptionService cron | Monthly debit from agency wallet. |
| `REFUND` | Admin tool | Manual refund credit. |
| `WITHDRAWAL` | Withdrawal flow | Records the debit; payout happens out-of-band. |
| `TOPUP` | PaymentService → success handler | Credits any wallet after a successful gateway payment. |
| `ADJUSTMENT` | Admin manual | Catch-all for one-off corrections. |
| `REFERRAL_REWARD` | (future) referral system | Reserved category. |

---

## Adding a new mutation type

1. Add the value to the Prisma `WalletTransactionCategory` enum + migrate.
2. The producer (a service) calls `walletService.credit(...)` /
   `walletService.debit(...)` with the new category and an `idempotencyKey`-
   shaped `referenceType` + `referenceId` so retries don't double-apply.
3. No service / repository edit here.

---

## Risk notes

- **Never write to `wallets.balance` outside `WalletService.apply`.** The
  invariant that "balance == SUM(transactions)" is the entire reason this
  module exists. The reconcile helper assumes that invariant; if you bypass
  it, reconcile will silently overwrite the cache with the journal sum.
- **Never DELETE or UPDATE a wallet_transactions row.** History is the audit
  trail. Issue a compensating ADJUSTMENT row instead.
- **Decimal precision**: amounts are `Prisma.Decimal`. Keep them as
  `Decimal`/`string` in JS — never coerce to `Number`.
- **Cross-currency** is out of scope. The unique key is
  `(ownerType, ownerId, currency)` so adding multi-currency later is a
  service-level change, not a schema migration.
