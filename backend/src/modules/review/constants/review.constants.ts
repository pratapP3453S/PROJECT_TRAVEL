/**
 * Review module — DI tokens and feature constants.
 *
 * The polymorphic review target is the headline OCP surface here. Each
 * reviewable entity (`PACKAGE`, `AGENCY`, …) has a small "target resolver"
 * class. A single `REVIEW_TARGET_RESOLVERS` multi-provider injects them all
 * into ReviewService; routing is keyed on the `ReviewTarget` enum value.
 *
 * Adding a new reviewable entity = add a Prisma enum value + a resolver class
 * + register it. ReviewService and ReviewController stay untouched.
 */
export const REVIEW_TARGET_RESOLVERS = Symbol('REVIEW_TARGET_RESOLVERS');
export const REVIEW_RATING_AGGREGATOR = Symbol('REVIEW_RATING_AGGREGATOR');

export type ReviewAggregatorMode = 'mean';

export const REVIEW_DEFAULTS = {
  /** Default page size for review listings. */
  DEFAULT_LIMIT: 10,
  /** Inclusive rating bounds enforced at the DTO layer. */
  MIN_RATING: 1,
  MAX_RATING: 5,
} as const;
