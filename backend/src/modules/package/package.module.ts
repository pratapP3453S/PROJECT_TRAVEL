import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { AgencyModule } from '../agency/agency.module';
import { ISlugGenerator } from '../agency/interfaces/slug-generator.interface';
import {
  PACKAGE_PRICING_POLICY,
  PACKAGE_PUBLISH_POLICY,
  PACKAGE_SEARCH_STRATEGY,
  PACKAGE_SLUG_GENERATOR,
  PackagePricingMode,
  PackagePublishMode,
  PackageSearchMode,
  PackageSlugMode,
} from './constants/package.constants';
import { IPackageSearchStrategy } from './interfaces/package-search-strategy.interface';
import { IPricingPolicy } from './interfaces/pricing-policy.interface';
import { IPackagePublishPolicy } from './interfaces/publish-policy.interface';
import { PackageController } from './package.controller';
import { PackageRepository } from './package.repository';
import { PackageService } from './package.service';
import { DefaultPackageSlugGenerator } from './strategies/default-package-slug.generator';
import { PerHeadPricingPolicy } from './strategies/per-head-pricing.policy';
import { PrismaPackageSearch } from './strategies/prisma-package-search.strategy';
import { VerifiedAgencyPublishPolicy } from './strategies/verified-agency.publish-policy';

/**
 * Package strategy registries — the OCP extension surface.
 *
 * Four orthogonal axes, each picked by its own env switch:
 *   • PACKAGE_SEARCH_MODE   → prisma (default)
 *   • PACKAGE_PRICING_MODE  → per-head (default)
 *   • PACKAGE_PUBLISH_MODE  → requires-verified-agency (default)
 *   • PACKAGE_SLUG_MODE     → default (only)
 *
 * Adding a variant on any axis is a class + a registry entry — never a
 * service edit.
 */
type SearchClass = Type<IPackageSearchStrategy>;
type PricingClass = Type<IPricingPolicy>;
type PublishClass = Type<IPackagePublishPolicy>;
type SlugClass = Type<ISlugGenerator>;

const SEARCH_REGISTRY: Record<PackageSearchMode, SearchClass> = {
  prisma: PrismaPackageSearch,
};

const PRICING_REGISTRY: Record<PackagePricingMode, PricingClass> = {
  'per-head': PerHeadPricingPolicy,
};

const PUBLISH_REGISTRY: Record<PackagePublishMode, PublishClass> = {
  'requires-verified-agency': VerifiedAgencyPublishPolicy,
};

const SLUG_REGISTRY: Record<PackageSlugMode, SlugClass> = {
  default: DefaultPackageSlugGenerator,
};

/**
 * PackageModule — root module for the tourism package marketplace.
 *
 * Use PackageModule.forRoot() in AppModule. The static factory:
 *  - resolves all four strategies from env vars (sensible defaults).
 *  - binds each concrete class to its DI token.
 *  - imports AgencyModule because PackageService asks for the caller's agency
 *    (one-call, no remote — same Nest container).
 *
 * The pricing policy is exported via PACKAGE_PRICING_POLICY so BookingService
 * can consume the same instance — pricing math should not be defined twice.
 */
@Module({})
export class PackageModule {
  static forRoot(): DynamicModule {
    const SearchClass = pick(
      SEARCH_REGISTRY,
      (process.env.PACKAGE_SEARCH_MODE || 'prisma') as PackageSearchMode,
      'PACKAGE_SEARCH_MODE',
    );
    const PricingClass = pick(
      PRICING_REGISTRY,
      (process.env.PACKAGE_PRICING_MODE || 'per-head') as PackagePricingMode,
      'PACKAGE_PRICING_MODE',
    );
    const PublishClass = pick(
      PUBLISH_REGISTRY,
      (process.env.PACKAGE_PUBLISH_MODE || 'requires-verified-agency') as PackagePublishMode,
      'PACKAGE_PUBLISH_MODE',
    );
    const SlugClass = pick(
      SLUG_REGISTRY,
      (process.env.PACKAGE_SLUG_MODE || 'default') as PackageSlugMode,
      'PACKAGE_SLUG_MODE',
    );

    const providers: Provider[] = [
      PackageRepository,
      PackageService,
      SearchClass,
      PricingClass,
      PublishClass,
      SlugClass,
      { provide: PACKAGE_SEARCH_STRATEGY, useExisting: SearchClass },
      { provide: PACKAGE_PRICING_POLICY, useExisting: PricingClass },
      { provide: PACKAGE_PUBLISH_POLICY, useExisting: PublishClass },
      { provide: PACKAGE_SLUG_GENERATOR, useExisting: SlugClass },
    ];

    return {
      module: PackageModule,
      // SubscriptionModule pulled in via lazy require to avoid a TS circular
      // import (SubscriptionModule already imports AgencyModule). The DI
      // resolves correctly at runtime.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      imports: [AgencyModule.forRoot(), require('../subscription/subscription.module').SubscriptionModule.forRoot()],
      controllers: [PackageController],
      providers,
      exports: [
        PackageService,
        PackageRepository,
        PACKAGE_PRICING_POLICY,
      ],
    };
  }

  static register(): DynamicModule {
    return PackageModule.forRoot();
  }
}

function pick<K extends string, T>(registry: Record<K, T>, key: K, envName: string): T {
  const found = registry[key];
  if (!found) {
    throw new Error(
      `PackageModule: no implementation registered for ${envName}="${key}". ` +
        `Supported: ${Object.keys(registry).join(', ')}.`,
    );
  }
  return found;
}
