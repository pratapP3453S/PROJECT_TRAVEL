import { AgencySubscription, SubscriptionPlan } from '@prisma/client';

/**
 * QuotaContext — what the policy needs to make a decision.
 *
 * Loaded once by SubscriptionService.guardCanPublish() and passed in so the
 * policy stays pure (no DB access of its own). Adding a field here is the
 * only contract change for new policy implementations.
 */
export interface QuotaContext {
  agencyId: string;
  subscription: AgencySubscription;
  plan: SubscriptionPlan;
  /** How many active (PUBLISHED, not soft-deleted, not expired) packages exist. */
  activePackageCount: number;
  /** Most recent PUBLISHED package's createdAt — used for the cooldown check. */
  lastPublishedAt: Date | null;
}

/**
 * IPackageQuotaPolicy — strategy that decides whether an agency may publish
 * another package right now. Throws an ApiError on rejection so the caller
 * surfaces the right HTTP status (subscription-required, limit reached,
 * cooldown, …).
 *
 * Implementations:
 *   • PlanQuotaPackagePolicy — reads `plan.maxActivePackages` /
 *     `plan.packageUploadCooldownHours` (default).
 *   • Future: TrustScoreQuotaPolicy / RegionQuotaPolicy / …
 */
export interface IPackageQuotaPolicy {
  assertCanPublish(ctx: QuotaContext): void;
}
