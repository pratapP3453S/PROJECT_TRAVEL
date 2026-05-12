import { Injectable } from '@nestjs/common';
import {
  Wallet,
  WalletOwnerType,
  WalletTransaction,
  WalletTransactionCategory,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  BaseRepository,
  PaginatedFindResult,
} from '../../database/repositories/base.repository';
import { ApiResponse } from '../../common/responses/api.response';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { WALLET_DEFAULTS } from './constants/wallet.constants';

/**
 * WalletRepository — thin Prisma façade over wallets / wallet_transactions.
 *
 * The clever bit (the SUM-checked, in-transaction credit/debit) lives in
 * WalletService — this class only exposes the read paths plus a tiny
 * `findOrCreate` helper used at boot to ensure the platform wallet exists.
 */
@Injectable()
export class WalletRepository extends BaseRepository<Wallet> {
  protected readonly modelName = 'wallet';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Look up the wallet for (ownerType, ownerId, currency). */
  async findFor(
    ownerType: WalletOwnerType,
    ownerId: string,
    currency: string = WALLET_DEFAULTS.CURRENCY,
  ): Promise<Wallet | null> {
    return this.prisma.wallet.findFirst({
      where: { ownerType, ownerId, currency },
    });
  }

  /** Idempotent — used by WalletService.ensureFor and bootstrap seeding. */
  async ensure(
    ownerType: WalletOwnerType,
    ownerId: string,
    currency: string = WALLET_DEFAULTS.CURRENCY,
  ): Promise<Wallet> {
    const existing = await this.findFor(ownerType, ownerId, currency);
    if (existing) return existing;
    return this.prisma.wallet.create({
      data: { ownerType, ownerId, currency },
    });
  }

  async listTransactions(
    walletId: string,
    query: PaginationDto,
    filters: { category?: WalletTransactionCategory } = {},
  ): Promise<PaginatedFindResult<WalletTransaction>> {
    const { page = 1, limit = WALLET_DEFAULTS.HISTORY_LIMIT } = query;
    const skip = (page - 1) * limit;
    const where = {
      walletId,
      ...(filters.category ? { category: filters.category } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);
    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }
}
