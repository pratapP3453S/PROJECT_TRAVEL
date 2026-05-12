import { OtpPurpose } from '@prisma/client';

/**
 * StoredOtp — record persisted by IOtpStore.
 *
 * The hash field is a bcrypt-hashed code — the raw OTP is never persisted
 * (only ever delivered via the notification channel). attemptsRemaining
 * decrements on every failed `verify`; the record self-invalidates when it
 * hits zero, stopping a brute-force probe at 5 tries by default.
 */
export interface StoredOtp {
  hash: string;
  attemptsRemaining: number;
  /** Absolute expiry — UTC milliseconds. */
  expiresAt: number;
  /** Absolute timestamp of the request — used for throttling. */
  requestedAt: number;
}

/**
 * IOtpStore — pluggable persistence for short-lived OTP records.
 *
 * Implementations:
 *   • InMemoryOtpStore  — default fallback (single-process, lost on restart;
 *                         fine for solo-dev and tests).
 *   • RedisOtpStore     — production; survives restarts, scales horizontally.
 *                         Auto-selected when REDIS_URL is configured.
 *
 * The interface is purpose-keyed so a single user can have an active EMAIL_VERIFICATION
 * OTP and an active PASSWORD_RESET OTP simultaneously without collision.
 */
export interface IOtpStore {
  /** Returns the human-friendly name for logs / health checks. */
  readonly name: string;

  /** Persist (or replace) the OTP for (purpose, identifier). TTL is enforced by the store. */
  put(purpose: OtpPurpose, identifier: string, record: StoredOtp): Promise<void>;

  /** Read the current record (or null if absent / expired). */
  get(purpose: OtpPurpose, identifier: string): Promise<StoredOtp | null>;

  /** Persist mutated state after a failed verification (decremented attempts). */
  update(purpose: OtpPurpose, identifier: string, record: StoredOtp): Promise<void>;

  /** Remove the record after success or terminal failure. */
  delete(purpose: OtpPurpose, identifier: string): Promise<void>;
}
