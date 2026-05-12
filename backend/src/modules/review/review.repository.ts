import { Injectable } from '@nestjs/common';
import { Prisma, Review, ReviewTarget } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  BaseRepository,
  PaginatedFindResult,
} from '../../database/repositories/base.repository';
import { ApiResponse } from '../../common/responses/api.response';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { REVIEW_DEFAULTS } from './constants/review.constants';

const AUTHOR_SELECT: Prisma.UserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  avatar: true,
};

/**
 * ReviewRepository — Prisma data access for the reviews table.
 *
 * Soft-delete: every read here filters `deletedAt: null`. The base class
 * `findById()` does not — use `findActiveById()` instead.
 *
 * The aggregate query lives in `MeanRatingAggregator` (a strategy), not here:
 * keeping the math pluggable means a different aggregator (weighted /
 * Bayesian / trimmed) can replace it without touching the repository.
 *
 * Inherits BaseRepository<Review>.
 */
@Injectable()
export class ReviewRepository extends BaseRepository<Review> {
  protected readonly modelName = 'review';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Active record by id (excludes soft-deleted). */
  async findActiveById(id: string): Promise<Review | null> {
    return this.prisma.review.findFirst({ where: { id, deletedAt: null } });
  }

  /** Looks up the (author × target) review used by the duplicate guard. */
  async findExisting(
    authorId: string,
    targetType: ReviewTarget,
    targetId: string,
  ): Promise<Review | null> {
    return this.prisma.review.findFirst({
      where: { authorId, targetType, targetId, deletedAt: null },
    });
  }

  async listForTarget(
    targetType: ReviewTarget,
    targetId: string,
    query: PaginationDto,
  ): Promise<PaginatedFindResult<Review>> {
    const { page = 1, limit = REVIEW_DEFAULTS.DEFAULT_LIMIT } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ReviewWhereInput = { targetType, targetId, deletedAt: null };

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { author: { select: AUTHOR_SELECT } },
      }),
      this.prisma.review.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }
}
