import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { AgencyModule } from '../agency/agency.module';
import {
  PACKAGE_QUOTA_POLICY,
  PackageQuotaPolicyMode,
} from './constants/subscription.constants';
import { IPackageQuotaPolicy } from './interfaces/package-quota-policy.interface';
import { PlanQuotaPackagePolicy } from './strategies/plan-quota.policy';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionRepository } from './subscription.repository';
import { SubscriptionService } from './subscription.service';

/**
 * Quota-policy registry — the OCP extension point.
 *
 * Adding a new policy (e.g. region-aware, trust-score-aware) is a class +
 * one entry here. SubscriptionService and PackageService stay untouched.
 */
type QuotaClass = Type<IPackageQuotaPolicy>;

const QUOTA_REGISTRY: Record<PackageQuotaPolicyMode, QuotaClass> = {
  'plan-quota': PlanQuotaPackagePolicy,
};

@Module({})
export class SubscriptionModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.PACKAGE_QUOTA_MODE || 'plan-quota') as PackageQuotaPolicyMode;
    const PolicyClass = QUOTA_REGISTRY[mode];
    if (!PolicyClass) {
      throw new Error(
        `SubscriptionModule: no policy for PACKAGE_QUOTA_MODE="${mode}". ` +
          `Supported: ${Object.keys(QUOTA_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      SubscriptionRepository,
      SubscriptionService,
      PolicyClass,
      { provide: PACKAGE_QUOTA_POLICY, useExisting: PolicyClass },
    ];

    return {
      module: SubscriptionModule,
      imports: [AgencyModule.forRoot()],
      controllers: [SubscriptionController],
      providers,
      exports: [SubscriptionService, SubscriptionRepository],
    };
  }

  static register(): DynamicModule {
    return SubscriptionModule.forRoot();
  }
}
