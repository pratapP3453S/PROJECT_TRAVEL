/**
 * OTP module — DI tokens and feature constants.
 *
 * Two strategy axes: storage (where OTP hashes live) and generation (how the
 * code is minted). Verification policy lives inside OtpService and is shared
 * across all stores and generators.
 */
export const OTP_STORE = Symbol('OTP_STORE');
export const OTP_GENERATOR = Symbol('OTP_GENERATOR');

export type OtpStoreMode = 'in-memory' | 'redis';
export type OtpGeneratorMode = 'numeric-6' | 'numeric-4';

export const OTP_DEFAULTS = {
  /** Default TTL in seconds. 10 minutes is the auth-flow standard. */
  TTL_SECONDS: 600,
  /** Maximum verification attempts per stored OTP before it self-invalidates. */
  MAX_ATTEMPTS: 5,
  /** Throttle window: minimum seconds between successive `request` calls per (purpose, identifier). */
  THROTTLE_SECONDS: 60,
  /** bcrypt cost for hashing the OTP — short-lived secret, modest cost. */
  HASH_ROUNDS: 8,
} as const;
