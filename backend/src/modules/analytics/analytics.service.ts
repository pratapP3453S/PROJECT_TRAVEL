import { Inject, Injectable } from '@nestjs/common';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { ANALYTICS_PROVIDER } from './constants/analytics.constants';
import { IAnalyticsProvider } from './interfaces/analytics-provider.interface';
import {
  AgencyAnalyticsSummary,
  DateRange,
  PlatformAnalyticsSummary,
} from './interfaces/analytics.interface';
import { AnalyticsRepository } from './analytics.repository';

/** Analytics aggregations are expensive — cache for 300 s (5 min). */
const ANALYTICS_TTL = 300;

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(ANALYTICS_PROVIDER) private readonly provider: IAnalyticsProvider,
    private readonly repo: AnalyticsRepository,
    private readonly cache: CacheService,
  ) {}

  private buildRange(days = 30): DateRange {
    const to = new Date();
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return { from, to };
  }

  getAgencyAnalytics(agencyId: string, days = 30): Promise<AgencyAnalyticsSummary> {
    return this.cache.getOrSet(
      CACHE_KEYS.ANALYTICS_AGENCY(agencyId, days),
      () => this.provider.getAgencyAnalytics(agencyId, this.buildRange(days)),
      ANALYTICS_TTL,
    );
  }

  getPlatformAnalytics(days = 30): Promise<PlatformAnalyticsSummary> {
    return this.cache.getOrSet(
      CACHE_KEYS.ANALYTICS_PLATFORM(days),
      () => this.provider.getPlatformAnalytics(this.buildRange(days)),
      ANALYTICS_TTL,
    );
  }

  /** Called by AnalyticsProcessor — always bypasses cache (writes a fresh snapshot). */
  async snapshotAgency(agencyId: string): Promise<void> {
    const payload = await this.provider.getAgencyAnalytics(agencyId, this.buildRange(30));
    // Invalidate the cache so next read reflects the snapshot.
    await this.cache.del(CACHE_KEYS.ANALYTICS_AGENCY(agencyId, 30));
    await this.repo.upsertSnapshot({
      dimension: 'agency',
      entityId: agencyId,
      period: 'monthly',
      snapshotAt: new Date(),
      payload: {
        earnings: payload.earnings,
        bookings: { total: payload.bookingTrends.reduce((s, t) => s + t.count, 0), confirmed: 0 },
        packages: { total: payload.totalPackages, published: payload.publishedPackages },
        bookingTrends: payload.bookingTrends,
      },
    });
  }

  async snapshotPlatform(): Promise<void> {
    const payload = await this.provider.getPlatformAnalytics(this.buildRange(30));
    await this.cache.del(CACHE_KEYS.ANALYTICS_PLATFORM(30));
    await this.repo.upsertSnapshot({
      dimension: 'platform',
      entityId: null,
      period: 'monthly',
      snapshotAt: new Date(),
      payload: {
        bookings: { total: payload.totalBookings, confirmed: payload.confirmedBookings },
        bookingTrends: payload.bookingTrends,
      },
    });
  }

  getSnapshots(dimension: string, entityId?: string, period = 'monthly', limit = 12) {
    return this.repo.findLatest({ dimension, entityId, period, limit });
  }
}
