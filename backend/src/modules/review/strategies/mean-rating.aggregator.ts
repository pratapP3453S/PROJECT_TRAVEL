import { Injectable } from '@nestjs/common';
import { ReviewTarget } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { IRatingAggregator } from '../interfaces/rating-aggregator.interface';
import { RatingSummary } from '../interfaces/review.interface';

/**
 * MeanRatingAggregator — default IRatingAggregator.
 *
 * Computes the arithmetic mean across all non-soft-deleted reviews for a
 * given (targetType, targetId). Single round-trip via Prisma `aggregate`.
 *
 * Edge case: zero reviews → `{ ratingAverage: 0, ratingCount: 0 }`. This is
 * the snapshot the target row should display when its last review is
 * deleted, so we deliberately return zero rather than null.
 */
@Injectable()
export class MeanRatingAggregator implements IRatingAggregator {
  constructor(private readonly prisma: PrismaService) {}

  async aggregate(targetType: ReviewTarget, targetId: string): Promise<RatingSummary> {
    const agg = await this.prisma.review.aggregate({
      where: { targetType, targetId, deletedAt: null },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return {
      ratingAverage: agg._avg.rating ?? 0,
      ratingCount: agg._count._all,
    };
  }
}
