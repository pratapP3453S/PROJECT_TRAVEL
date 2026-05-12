/**
 * IOtpGenerator — produces the human-friendly code shipped to the user.
 *
 * Implementations:
 *   • Numeric6Generator — default; 6-digit decimal.
 *   • Numeric4Generator — alternative for SMS-constrained channels.
 *
 * Pure: no I/O, no side effects. Uniqueness is irrelevant — codes are
 * single-use and bound to a (purpose, identifier) by the store.
 */
export interface IOtpGenerator {
  generate(): string;
}
