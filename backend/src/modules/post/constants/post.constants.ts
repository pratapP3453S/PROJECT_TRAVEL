/**
 * Post module — DI tokens and feature constants.
 *
 * Symbol-keyed tokens are the OCP extension surface: services depend on the
 * token, the module binds the token to whichever concrete strategy class is
 * configured. Adding a new strategy is a class + one registry entry — never
 * a service-layer edit.
 */
export const HASHTAG_EXTRACTOR = Symbol('HASHTAG_EXTRACTOR');
export const POST_VISIBILITY_POLICY = Symbol('POST_VISIBILITY_POLICY');
export const FEED_RANKING_STRATEGY = Symbol('FEED_RANKING_STRATEGY');

export type HashtagExtractorMode = 'regex';
export type FeedRankingMode = 'chronological';
export type VisibilityPolicyMode = 'standard';

export const POST_DEFAULTS = {
  /** Maximum number of hashtags persisted per post (extras are silently trimmed). */
  MAX_HASHTAGS_PER_POST: 20,
  /** Hashtag length bounds enforced by the extractor (min, max). */
  MIN_HASHTAG_LENGTH: 2,
  MAX_HASHTAG_LENGTH: 40,
  /** Default page size for the public feed when caller does not supply one. */
  DEFAULT_FEED_LIMIT: 10,
  /** Default page size for comment lists. */
  DEFAULT_COMMENTS_LIMIT: 20,
} as const;
