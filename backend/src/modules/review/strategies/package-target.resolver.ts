import { Injectable } from '@nestjs/common';
import { ReviewTarget } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { IReviewTargetResolver } from '../interfaces/review-target-resolver.interface';
import { RatingSummary } from '../interfaces/review.interface';

/**
 * PackageTargetResolver — handles `ReviewTarget.PACKAGE`.
 *
 * Eligibility: any non-soft-deleted package row. We deliberately do NOT
 * restrict to PUBLISHED — once a package is reviewed, archiving it later
 * should not make those reviews orphaned.
 */
@Injectable()
export class PackageTargetResolver implements IReviewTargetResolver {
  readonly target = ReviewTarget.PACKAGE;

  constructor(private readonly prisma: PrismaService) {}

  async exists(targetId: string): Promise<boolean> {
    const row = await this.prisma.package.findFirst({
      where: { id: targetId, deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }

  async applyRatingSummary(targetId: string, summary: RatingSummary): Promise<void> {
    await this.prisma.package.update({
      where: { id: targetId },
      data: { ratingAverage: summary.ratingAverage, ratingCount: summary.ratingCount },
    });
  }
}
