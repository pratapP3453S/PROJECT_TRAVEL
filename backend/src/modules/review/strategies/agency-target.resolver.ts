import { Injectable } from '@nestjs/common';
import { ReviewTarget } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { IReviewTargetResolver } from '../interfaces/review-target-resolver.interface';
import { RatingSummary } from '../interfaces/review.interface';

/**
 * AgencyTargetResolver — handles `ReviewTarget.AGENCY`.
 *
 * Eligibility: any non-soft-deleted agency row. Verification status is
 * intentionally not gated — a SUSPENDED agency's prior reviews remain
 * visible (and influential to the agency's future rehabilitation).
 */
@Injectable()
export class AgencyTargetResolver implements IReviewTargetResolver {
  readonly target = ReviewTarget.AGENCY;

  constructor(private readonly prisma: PrismaService) {}

  async exists(targetId: string): Promise<boolean> {
    const row = await this.prisma.agency.findFirst({
      where: { id: targetId, deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }

  async applyRatingSummary(targetId: string, summary: RatingSummary): Promise<void> {
    await this.prisma.agency.update({
      where: { id: targetId },
      data: { ratingAverage: summary.ratingAverage, ratingCount: summary.ratingCount },
    });
  }
}
