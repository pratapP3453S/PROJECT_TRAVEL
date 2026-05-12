import { ReviewTarget } from '@prisma/client';
import { RatingSummary } from './review.interface';

/**
 * IRatingAggregator — computes the (average, count) pair for a target.
 *
 * Why a strategy?
 *  Today: arithmetic mean. Tomorrow may be:
 *   • Weighted (verified bookings count double)
 *   • Bayesian (regularised toward prior)
 *   • Trimmed mean (drop top/bottom 5 %)
 *
 *  Concentrating the math here means swapping algorithms is a single class
 *  edit — never a service-layer edit.
 */
export interface IRatingAggregator {
  aggregate(targetType: ReviewTarget, targetId: string): Promise<RatingSummary>;
}
