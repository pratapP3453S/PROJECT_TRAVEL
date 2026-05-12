import { Injectable } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import {
  IPackageQuotaPolicy,
  QuotaContext,
} from '../interfaces/package-quota-policy.interface';

/**
 * PlanQuotaPackagePolicy — default IPackageQuotaPolicy.
 *
 * Reads two columns from the active plan:
 *
 *  • `maxActivePackages`           — hard ceiling. -1 means unlimited.
 *  • `packageUploadCooldownHours`  — minimum time between successive uploads.
 *                                    0 means no cooldown.
 *
 * The subscription status is checked upstream in SubscriptionService — by the
 * time we get here, we know the subscription is ACTIVE. Past-due / cancelled
 * cases throw their own errors before this policy runs.
 */
@Injectable()
export class PlanQuotaPackagePolicy implements IPackageQuotaPolicy {
  assertCanPublish(ctx: QuotaContext): void {
    if (
      ctx.plan.maxActivePackages !== -1 &&
      ctx.activePackageCount >= ctx.plan.maxActivePackages
    ) {
      throw ApiError.fromDefinition(Errors.PACKAGE_LIMIT_REACHED, {
        details: `Plan ${ctx.plan.name} allows ${ctx.plan.maxActivePackages} active packages. You have ${ctx.activePackageCount}.`,
      });
    }
    if (ctx.plan.packageUploadCooldownHours > 0 && ctx.lastPublishedAt) {
      const elapsedHours =
        (Date.now() - ctx.lastPublishedAt.getTime()) / (1000 * 60 * 60);
      const remaining = ctx.plan.packageUploadCooldownHours - elapsedHours;
      if (remaining > 0) {
        throw ApiError.fromDefinition(Errors.PACKAGE_UPLOAD_COOLDOWN, {
          details: `Try again in ~${Math.ceil(remaining)} hour(s).`,
        });
      }
    }
  }
}
