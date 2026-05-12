import { ReviewTarget } from '@prisma/client';
import { RatingSummary } from './review.interface';

/**
 * IReviewTargetResolver — adapter for one reviewable entity (PACKAGE, AGENCY,
 * future: TRIP_LEADER, ACCOMMODATION, …).
 *
 * Responsibilities of an implementation:
 *  • declare which `ReviewTarget` enum value it serves,
 *  • answer "does this target exist?" (so we never accept reviews against
 *    deleted or non-existent rows),
 *  • write the recomputed `RatingSummary` back to the target row so list
 *    surfaces can render the average without a join.
 *
 * Why a registry of resolvers rather than a switch?
 *  Adding a new reviewable entity is then ONE class + ONE registry entry.
 *  ReviewService never grows a `case` statement.
 */
export interface IReviewTargetResolver {
  /** Discriminator — must equal the Prisma enum value this resolver handles. */
  readonly target: ReviewTarget;

  /**
   * Returns true if the target row exists, is not soft-deleted, and is
   * eligible for reviews. Implementations decide what "eligible" means
   * (e.g. only PUBLISHED packages might be reviewable).
   */
  exists(targetId: string): Promise<boolean>;

  /**
   * Persists the current rating snapshot onto the target row.
   * Called by ReviewService after every review write so list cards stay
   * in sync without an aggregate query at read time.
   */
  applyRatingSummary(targetId: string, summary: RatingSummary): Promise<void>;
}
