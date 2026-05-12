import { Agency } from '@prisma/client';

/**
 * IPackagePublishPolicy — decides whether a given Agency may
 * create / publish a package right now.
 *
 * Default: requires the owning Agency to be VERIFIED.
 *
 * Why a strategy?
 *  Future deployments may require additional gates (subscription tier,
 *  KYC level, content moderation budget). Centralising the rule means
 *  PackageService stays free of policy churn.
 */
export interface IPackagePublishPolicy {
  /** Throws ApiError on rejection so the controller surfaces the right code. */
  assertCanPublish(agency: Agency): void;
}
