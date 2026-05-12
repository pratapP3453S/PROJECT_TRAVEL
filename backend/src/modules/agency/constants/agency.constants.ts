/**
 * Agency module — DI tokens and feature constants.
 *
 * Exposing strategies through symbol-keyed tokens (rather than concrete class
 * tokens) is what makes the OCP swap possible: AgencyService asks the container
 * for `AGENCY_VERIFICATION_POLICY` and gets whichever class the module bound,
 * with no consumer-side changes.
 */
export const AGENCY_VERIFICATION_POLICY = Symbol('AGENCY_VERIFICATION_POLICY');
export const AGENCY_SLUG_GENERATOR = Symbol('AGENCY_SLUG_GENERATOR');

/**
 * AgencyVerificationMode — choice key used by AgencyModule.forRoot() to pick
 * a concrete IAgencyVerificationPolicy from the policy registry.
 *
 *  - 'manual': agency is created in PENDING_VERIFICATION; an admin must approve.
 *  - 'auto'  : agency becomes VERIFIED on creation (development convenience —
 *              never enable in production unless you also gate signup).
 */
export type AgencyVerificationMode = 'manual' | 'auto';

export const AGENCY_DEFAULTS = {
  /** Maximum length of the auto-generated slug; keeps URLs readable. */
  MAX_SLUG_LENGTH: 80,
  /** Number of suffix retries before slug generation gives up. */
  SLUG_COLLISION_RETRIES: 5,
} as const;
