/**
 * Subscription module — DI tokens and constants.
 *
 * The package-quota policy decides whether a given agency may publish another
 * package right now. Today there is one implementation
 * (`PlanQuotaPackagePolicy`) which reads the plan limits; future policies
 * (e.g. trust-score gating) plug in here.
 */
export const PACKAGE_QUOTA_POLICY = Symbol('PACKAGE_QUOTA_POLICY');

export type PackageQuotaPolicyMode = 'plan-quota';

export const SUBSCRIPTION_DEFAULTS = {
  /** Grace period after expiry before the subscription is auto-CANCELLED. */
  GRACE_PERIOD_DAYS: 3,
} as const;
