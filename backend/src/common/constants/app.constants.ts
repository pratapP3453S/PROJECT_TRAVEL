/**
 * APP_CONSTANTS — numeric and regex application-wide constants.
 *
 * DEFAULT_PAGE / DEFAULT_LIMIT / MAX_LIMIT : pagination defaults (used in PaginationDto).
 * MIN/MAX_PASSWORD_LENGTH                  : enforced by RegisterDto via class-validator.
 * BCRYPT_ROUNDS                            : cost factor for bcrypt password hashing (10 = ~100ms).
 * UUID_REGEX / EMAIL_REGEX / PHONE_REGEX   : shared validation patterns for DTOs and guards.
 */
export const APP_CONSTANTS = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 100,
  MIN_PASSWORD_LENGTH: 8,
  MAX_PASSWORD_LENGTH: 128,
  BCRYPT_ROUNDS: 10,
  UUID_REGEX: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE_REGEX: /^\+?[1-9]\d{1,14}$/,
} as const;

/**
 * CACHE_KEYS — factory functions for Redis cache key strings.
 *
 * Using functions (not plain strings) prevents key collisions and makes
 * cache invalidation explicit — callers must always pass the identifying value.
 *
 * USER(id)            : full user profile cached by UserService.findById()
 * USER_BY_EMAIL(email): email → user lookup cached by auth flows
 * REFRESH_TOKEN(id)   : refresh token hash cache (currently unused; reserved)
 */
/**
 * CACHE_KEYS — factory functions for every Redis key used in the app.
 *
 * Convention: domain:qualifier:value
 *  All keys are prefixed by `tripkar:` via SharedModule keyPrefix — these
 *  factories return the suffix only.
 *
 * TTLs are NOT stored here (they belong at the call-site so readers can see
 * staleness semantics without looking up a constant).
 */
export const CACHE_KEYS = {
  // ── Auth / User ──────────────────────────────────────────────────────────
  USER: (id: string) => `user:${id}`,
  USER_BY_EMAIL: (email: string) => `user:email:${email}`,
  REFRESH_TOKEN: (userId: string) => `refresh_token:${userId}`,

  // ── Agency ───────────────────────────────────────────────────────────────
  AGENCY: (id: string) => `agency:${id}`,
  AGENCY_BY_SLUG: (slug: string) => `agency:slug:${slug}`,
  AGENCY_BY_OWNER: (ownerId: string) => `agency:owner:${ownerId}`,

  // ── Package ──────────────────────────────────────────────────────────────
  PACKAGE: (id: string) => `package:${id}`,
  PACKAGE_BY_SLUG: (slug: string) => `package:slug:${slug}`,

  // ── Subscription ─────────────────────────────────────────────────────────
  SUBSCRIPTION_PLANS: () => `subscription:plans`,
  SUBSCRIPTION_ACTIVE: (agencyId: string) => `subscription:active:${agencyId}`,

  // ── Admin ─────────────────────────────────────────────────────────────────
  ADMIN_DASHBOARD: () => `admin:dashboard`,

  // ── Analytics ─────────────────────────────────────────────────────────────
  ANALYTICS_AGENCY: (agencyId: string, days: number) => `analytics:agency:${agencyId}:${days}d`,
  ANALYTICS_PLATFORM: (days: number) => `analytics:platform:${days}d`,
} as const;

/**
 * QUEUE_NAMES — BullMQ queue name constants.
 * Used by @InjectQueue(QUEUE_NAMES.X) in producer services and
 * @Processor(QUEUE_NAMES.X) in processor classes.
 * Register new queue names here first, then add to JobsModule.
 */
export const QUEUE_NAMES = {
  EMAIL: 'email-queue',
  UPLOAD: 'upload-queue',
  NOTIFICATION: 'notification-queue',
  SUBSCRIPTION: 'subscription-queue',
  WALLET: 'wallet-queue',
  PACKAGE: 'package-queue',
  PAYMENT: 'payment-queue',
  EXPORT: 'export-queue',
  ANALYTICS: 'analytics-queue',
  INVOICE: 'invoice-queue',
} as const;

/**
 * JOB_NAMES — BullMQ job type name constants.
 * Passed as the first argument to queue.add(JOB_NAMES.X, data) in producers
 * and matched by @Process(JOB_NAMES.X) in processors.
 */
export const JOB_NAMES = {
  SEND_EMAIL: 'send-email',
  PROCESS_UPLOAD: 'process-upload',
  SEND_NOTIFICATION: 'send-notification',
  SUBSCRIPTION_DEDUCTION: 'subscription-deduction',
  SUBSCRIPTION_RENEW: 'subscription-renew',
  PACKAGE_EXPIRATION_SWEEP: 'package-expiration-sweep',
  WALLET_CREDIT_BOOKING_PAYOUT: 'wallet-credit-booking-payout',
  WALLET_SETTLE: 'wallet-settle',
  // Analytics + Document Generation
  EXPORT_CSV: 'export-csv',
  EXPORT_EXCEL: 'export-excel',
  GENERATE_INVOICE: 'generate-invoice',
  GENERATE_AGENCY_REPORT: 'generate-agency-report',
  ANALYTICS_SNAPSHOT_AGENCY: 'analytics-snapshot-agency',
  ANALYTICS_SNAPSHOT_PLATFORM: 'analytics-snapshot-platform',
} as const;

/**
 * Metadata keys used by NestJS Reflector to read decorator metadata in guards.
 *
 * ROLES_KEY        : set by @Roles(), read by RolesGuard
 * IS_PUBLIC_KEY    : set by @Public(), read by JwtAuthGuard
 * CURRENT_USER_KEY : reserved for @CurrentUser() param decorator context
 */
export const ROLES_KEY = 'roles';
export const IS_PUBLIC_KEY = 'isPublic';
export const CURRENT_USER_KEY = 'currentUser';
