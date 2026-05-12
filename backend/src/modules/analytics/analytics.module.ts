import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import {
  ANALYTICS_PROVIDER,
  AnalyticsProviderMode,
} from './constants/analytics.constants';
import { IAnalyticsProvider } from './interfaces/analytics-provider.interface';
import { PrismaAnalyticsProvider } from './strategies/prisma-analytics.provider';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsRepository } from './analytics.repository';
import { AnalyticsService } from './analytics.service';

/**
 * Analytics provider registry — OCP extension point.
 *
 * Adding a ClickHouse or BigQuery backend:
 *   1. Implement IAnalyticsProvider in ./strategies/<name>-analytics.provider.ts
 *   2. Add one entry to PROVIDER_REGISTRY below.
 *
 * AnalyticsService and every consumer stay untouched.
 */
type ProviderClass = Type<IAnalyticsProvider>;

const PROVIDER_REGISTRY: Record<AnalyticsProviderMode, ProviderClass> = {
  prisma: PrismaAnalyticsProvider,
};

@Module({})
export class AnalyticsModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.ANALYTICS_PROVIDER_MODE || 'prisma') as AnalyticsProviderMode;
    const ProviderClass = PROVIDER_REGISTRY[mode];
    if (!ProviderClass) {
      throw new Error(
        `AnalyticsModule: no provider for ANALYTICS_PROVIDER_MODE="${mode}". ` +
          `Supported: ${Object.keys(PROVIDER_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      AnalyticsRepository,
      AnalyticsService,
      ProviderClass,
      { provide: ANALYTICS_PROVIDER, useExisting: ProviderClass },
    ];

    return {
      module: AnalyticsModule,
      controllers: [AnalyticsController],
      providers,
      exports: [AnalyticsService],
    };
  }

  static register(): DynamicModule {
    return AnalyticsModule.forRoot();
  }
}
