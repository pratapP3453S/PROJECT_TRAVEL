/**
 * DI token for the active analytics provider (bound by AnalyticsModule.forRoot).
 * Inject with @Inject(ANALYTICS_PROVIDER).
 */
export const ANALYTICS_PROVIDER = Symbol('ANALYTICS_PROVIDER');

/**
 * Supported analytics provider modes — driven by ANALYTICS_PROVIDER_MODE env var.
 * "prisma" = real-time aggregation via Prisma queries (default / MVP).
 * "clickhouse" / "bigquery" = reserved for future analytical backends.
 */
export type AnalyticsProviderMode = 'prisma';
