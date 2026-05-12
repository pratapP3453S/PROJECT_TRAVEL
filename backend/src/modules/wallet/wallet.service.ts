import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  Prisma,
  Wallet,
  WalletOwnerType,
  WalletTransaction,
  WalletTransactionCategory,
  WalletTransactionType,
} from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../database/prisma/prisma.service';
import { PLATFORM_WALLET_OWNER_ID, WALLET_DEFAULTS } from './constants/wallet.constants';
import { WalletRepository } from './wallet.repository';

/**
 * MoveInput — what every credit / debit call supplies.
 *
 * `idempotencyKey` is used by the caller (e.g. booking payout) to make sure
 * a retried job does not double-credit. It maps to (referenceType, referenceId)
 * + category for the dedupe lookup — see `apply()`.
 */
export interface MoveInput {
  amount: number;          // positive major units; sign is decided by `type`
  type: WalletTransactionType;
  category: WalletTransactionCategory;
  referenceType?: string;
  referenceId?: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

/**
 * WalletService — owns every mutation of the wallet ledger.
 *
 * Invariants enforced here:
 *   1. Every (credit, debit) is exactly one row in `wallet_transactions`.
 *   2. The cached `wallets.balance` column updates inside the SAME Prisma
 *      `$transaction` as the journal insert. Drift is impossible unless the
 *      DB rolls back mid-transaction (in which case nothing is committed).
 *   3. Debits that would push the balance negative throw
 *      `WALLET_INSUFFICIENT_FUNDS` — we deliberately do NOT allow overdrafts
 *      anywhere in the platform.
 *   4. Idempotency: when (referenceType, referenceId, category) is supplied
 *      AND a transaction with that triple already exists on the wallet, the
 *      operation is a no-op and the existing row is returned.
 *
 * The platform-owned wallet is created lazily at module init so other
 * services can credit `PLATFORM_FEE` without checking existence.
 */
@Injectable()
export class WalletService implements OnModuleInit {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    private readonly walletRepository: WalletRepository,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.walletRepository.ensure(WalletOwnerType.PLATFORM, PLATFORM_WALLET_OWNER_ID);
  }

  // ─── Lookups ───────────────────────────────────────────────────────────

  ensureFor(
    ownerType: WalletOwnerType,
    ownerId: string,
    currency: string = WALLET_DEFAULTS.CURRENCY,
  ): Promise<Wallet> {
    return this.walletRepository.ensure(ownerType, ownerId, currency);
  }

  async getFor(ownerType: WalletOwnerType, ownerId: string): Promise<Wallet> {
    const wallet = await this.walletRepository.findFor(ownerType, ownerId);
    if (!wallet) throw ApiError.fromDefinition(Errors.WALLET_NOT_FOUND);
    return wallet;
  }

  /** Public read of the platform wallet — admin / dashboard surfaces. */
  platformWallet(): Promise<Wallet> {
    return this.getFor(WalletOwnerType.PLATFORM, PLATFORM_WALLET_OWNER_ID);
  }

  listTransactions(
    walletId: string,
    query: PaginationDto,
    filters: { category?: WalletTransactionCategory } = {},
  ) {
    return this.walletRepository.listTransactions(walletId, query, filters);
  }

  // ─── Mutations ─────────────────────────────────────────────────────────

  /** Convenience credit. */
  credit(
    ownerType: WalletOwnerType,
    ownerId: string,
    input: Omit<MoveInput, 'type'>,
  ): Promise<WalletTransaction> {
    return this.apply(ownerType, ownerId, { ...input, type: WalletTransactionType.CREDIT });
  }

  /** Convenience debit (rejects when balance would go negative). */
  debit(
    ownerType: WalletOwnerType,
    ownerId: string,
    input: Omit<MoveInput, 'type'>,
  ): Promise<WalletTransaction> {
    return this.apply(ownerType, ownerId, { ...input, type: WalletTransactionType.DEBIT });
  }

  /**
   * Core mutation. Runs in a single Prisma `$transaction`:
   *   1. Lock-free upsert of the wallet (the cached row).
   *   2. Idempotency probe — early-exit if (ref, category) already recorded.
   *   3. Compute new balance; reject debits that would go negative.
   *   4. Insert the journal row.
   *   5. Update the cached balance.
   *
   * The insert + update are atomic, so the cached column never lags the
   * journal even if the process is killed mid-call.
   */
  async apply(
    ownerType: WalletOwnerType,
    ownerId: string,
    input: MoveInput,
  ): Promise<WalletTransaction> {
    const currency = WALLET_DEFAULTS.CURRENCY;
    const signedAmount = new Prisma.Decimal(input.amount).mul(
      input.type === WalletTransactionType.CREDIT ? 1 : -1,
    );

    return this.prisma.$transaction(async (tx) => {
      // 1. Ensure wallet exists
      const wallet = await tx.wallet.upsert({
        where: { ownerType_ownerId_currency: { ownerType, ownerId, currency } },
        create: { ownerType, ownerId, currency },
        update: {},
      });

      // 2. Idempotency probe (only when reference supplied)
      if (input.referenceType && input.referenceId) {
        const existing = await tx.walletTransaction.findFirst({
          where: {
            walletId: wallet.id,
            referenceType: input.referenceType,
            referenceId: input.referenceId,
            category: input.category,
          },
        });
        if (existing) {
          this.logger.log(
            `Wallet move idempotency hit: walletId=${wallet.id} ref=${input.referenceType}:${input.referenceId} category=${input.category}`,
          );
          return existing;
        }
      }

      // 3. Compute next balance + bounds check
      const next = wallet.balance.add(signedAmount);
      if (input.type === WalletTransactionType.DEBIT && next.lessThan(0)) {
        throw ApiError.fromDefinition(Errors.WALLET_INSUFFICIENT_FUNDS, {
          details: `Need ${input.amount} ${currency}; have ${wallet.balance.toString()}.`,
        });
      }

      // 4. Insert the journal row + 5. update the cached balance
      const transaction = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: input.type,
          category: input.category,
          amount: signedAmount,
          balanceAfter: next,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          description: input.description,
          metadata: input.metadata !== undefined ? (input.metadata as Prisma.InputJsonValue) : Prisma.DbNull,
        },
      });
      await tx.wallet.update({ where: { id: wallet.id }, data: { balance: next } });
      return transaction;
    });
  }

  /**
   * Reconciliation helper — recomputes `wallets.balance` from the journal.
   * Useful for the admin "verify ledger" tool; should always be a no-op.
   */
  async reconcile(walletId: string): Promise<{ before: string; after: string; drift: string }> {
    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUniqueOrThrow({ where: { id: walletId } });
      const sum = await tx.walletTransaction.aggregate({
        where: { walletId },
        _sum: { amount: true },
      });
      const computed = sum._sum.amount ?? new Prisma.Decimal(0);
      const drift = wallet.balance.sub(computed);
      if (!drift.eq(0)) {
        await tx.wallet.update({ where: { id: walletId }, data: { balance: computed } });
        this.logger.warn(
          `Wallet drift corrected: walletId=${walletId} cached=${wallet.balance.toString()} computed=${computed.toString()}`,
        );
      }
      return {
        before: wallet.balance.toString(),
        after: computed.toString(),
        drift: drift.toString(),
      };
    });
  }
}
