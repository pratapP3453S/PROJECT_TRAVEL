import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IPricingPolicy, PricingContext } from '../interfaces/pricing-policy.interface';

/**
 * PerHeadPricingPolicy — default IPricingPolicy.
 *
 * Total = unitPrice × groupSize.
 *
 * Rationale: tour packages in this region are quoted per-person; deals over
 * groupSize live in agency-side promo flows (future). Discounts and seasonal
 * uplifts will land as separate strategies, not as flags here.
 */
@Injectable()
export class PerHeadPricingPolicy implements IPricingPolicy {
  computeTotal(ctx: PricingContext): Prisma.Decimal {
    return ctx.unitPrice.mul(ctx.groupSize);
  }
}
