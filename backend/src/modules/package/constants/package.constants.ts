/**
 * Package module — DI tokens and feature constants.
 *
 * Each strategy is exposed via a symbol-keyed token so the active
 * implementation can be swapped through PackageModule.forRoot() without
 * touching any consumer.
 */
export const PACKAGE_SEARCH_STRATEGY = Symbol('PACKAGE_SEARCH_STRATEGY');
export const PACKAGE_PRICING_POLICY = Symbol('PACKAGE_PRICING_POLICY');
export const PACKAGE_PUBLISH_POLICY = Symbol('PACKAGE_PUBLISH_POLICY');
export const PACKAGE_SLUG_GENERATOR = Symbol('PACKAGE_SLUG_GENERATOR');

export type PackageSearchMode = 'prisma';
export type PackagePricingMode = 'per-head';
export type PackagePublishMode = 'requires-verified-agency';
export type PackageSlugMode = 'default';

export const PACKAGE_DEFAULTS = {
  /** Default page size for the public browse endpoint. */
  DEFAULT_LIMIT: 12,
  /** Maximum slug length. */
  MAX_SLUG_LENGTH: 120,
  /** Slug collision retry budget. */
  SLUG_COLLISION_RETRIES: 5,
} as const;
