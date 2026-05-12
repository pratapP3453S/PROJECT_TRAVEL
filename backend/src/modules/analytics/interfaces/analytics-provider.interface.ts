import {
  AgencyAnalyticsSummary,
  DateRange,
  PlatformAnalyticsSummary,
} from './analytics.interface';

/**
 * IAnalyticsProvider — the OCP extension contract.
 *
 * Implement this interface to swap the underlying analytics backend
 * (Prisma → ClickHouse → BigQuery) without touching AnalyticsService.
 *
 * Every method receives a DateRange so callers control the granularity.
 */
export interface IAnalyticsProvider {
  /** Aggregate metrics for a single agency over the given period. */
  getAgencyAnalytics(agencyId: string, range: DateRange): Promise<AgencyAnalyticsSummary>;

  /** Platform-level aggregation over the given period (admin only). */
  getPlatformAnalytics(range: DateRange): Promise<PlatformAnalyticsSummary>;
}
