/**
 * Wallet module — DI tokens and constants.
 *
 * The platform-owned wallet uses a sentinel ownerId so it has a stable
 * lookup key — there is no real user / agency to attach it to.
 */
export const PLATFORM_WALLET_OWNER_ID = 'platform';

export const WALLET_DEFAULTS = {
  CURRENCY: 'INR',
  /** Default page size for transaction history reads. */
  HISTORY_LIMIT: 20,
} as const;
