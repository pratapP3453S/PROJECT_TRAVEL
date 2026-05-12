import { Inject, Injectable, Logger } from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { OTP_DEFAULTS, OTP_GENERATOR, OTP_STORE } from './constants/otp.constants';
import { IOtpGenerator } from './interfaces/otp-generator.interface';
import { IOtpStore } from './interfaces/otp-store.interface';

/**
 * IssuedOtp — what `OtpService.issue` returns to the caller (typically AuthService).
 * The raw code is exposed so the caller can hand it to NotificationService —
 * after that, it must never be persisted again.
 */
export interface IssuedOtp {
  code: string;
  ttlSeconds: number;
  ttlMinutes: number;
}

/**
 * OtpService — owns OTP issuance, throttling, and verification.
 *
 * Responsibility:
 *   issue(purpose, identifier)   → mint a code, hash + store it, return raw
 *   verify(purpose, identifier, code) → constant-time compare, decrement
 *                                       attempts, throw on mismatch / expiry
 *
 * Throttling:
 *   `issue` rejects with `OTP_THROTTLED` if the previous issuance for the
 *   same (purpose, identifier) was within `THROTTLE_SECONDS`. This prevents
 *   inbox-flooding on a "resend" button.
 *
 * Attempt limit:
 *   Every `verify` decrements `attemptsRemaining`. When it hits zero the
 *   record is deleted; the next `verify` then sees no record and throws
 *   `OTP_INVALID`. This is the brute-force guard for a stolen email.
 *
 * Used by: AuthService (verify-email, password-reset, 2FA login).
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    @Inject(OTP_STORE) private readonly store: IOtpStore,
    @Inject(OTP_GENERATOR) private readonly generator: IOtpGenerator,
  ) {}

  /**
   * Issue a fresh OTP for (purpose, identifier).
   *
   * Flow:
   *  1. Existing record? → throttle if requested too recently.
   *  2. Generate raw code via IOtpGenerator.
   *  3. bcrypt-hash the code (raw never persisted).
   *  4. Store with full attempt budget + TTL.
   *  5. Return raw code (caller hands it to NotificationService).
   *
   * Throws:
   *  - ApiError [429] OTP_THROTTLED — too soon since the previous issuance.
   */
  async issue(
    purpose: OtpPurpose,
    identifier: string,
    options: { ttlSeconds?: number } = {},
  ): Promise<IssuedOtp> {
    const ttlSeconds = options.ttlSeconds ?? OTP_DEFAULTS.TTL_SECONDS;

    const existing = await this.store.get(purpose, identifier);
    if (existing && Date.now() - existing.requestedAt < OTP_DEFAULTS.THROTTLE_SECONDS * 1000) {
      const retryAfter = Math.ceil(
        OTP_DEFAULTS.THROTTLE_SECONDS - (Date.now() - existing.requestedAt) / 1000,
      );
      throw ApiError.fromDefinition(Errors.OTP_THROTTLED, {
        details: `Try again in ${retryAfter}s.`,
      });
    }

    const code = this.generator.generate();
    const hash = await bcrypt.hash(code, OTP_DEFAULTS.HASH_ROUNDS);

    await this.store.put(purpose, identifier, {
      hash,
      attemptsRemaining: OTP_DEFAULTS.MAX_ATTEMPTS,
      expiresAt: Date.now() + ttlSeconds * 1000,
      requestedAt: Date.now(),
    });

    this.logger.log(`OTP issued: purpose=${purpose} identifier=${identifier} ttl=${ttlSeconds}s`);
    return { code, ttlSeconds, ttlMinutes: Math.ceil(ttlSeconds / 60) };
  }

  /**
   * Verify a candidate OTP. On success the record is consumed (deleted).
   *
   * Throws:
   *  - ApiError [401] OTP_INVALID  — no active record OR code mismatch
   *                                  (after possibly decrementing attempts).
   *  - ApiError [401] OTP_EXPIRED  — record TTL elapsed (store returned null).
   *
   * The store returning `null` covers both "never existed" and "expired";
   * we report OTP_INVALID for both so an attacker cannot distinguish them
   * (the OTP itself is the only secret here — its presence/absence isn't).
   */
  async verify(purpose: OtpPurpose, identifier: string, code: string): Promise<void> {
    const record = await this.store.get(purpose, identifier);
    if (!record) {
      throw ApiError.fromDefinition(Errors.OTP_INVALID);
    }

    const matches = await bcrypt.compare(code, record.hash);
    if (matches) {
      await this.store.delete(purpose, identifier);
      this.logger.log(`OTP verified: purpose=${purpose} identifier=${identifier}`);
      return;
    }

    const remaining = record.attemptsRemaining - 1;
    if (remaining <= 0) {
      await this.store.delete(purpose, identifier);
      this.logger.warn(
        `OTP attempts exhausted: purpose=${purpose} identifier=${identifier} (record consumed)`,
      );
      throw ApiError.fromDefinition(Errors.OTP_INVALID);
    }
    await this.store.update(purpose, identifier, { ...record, attemptsRemaining: remaining });
    throw ApiError.fromDefinition(Errors.OTP_INVALID, {
      details: `${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    });
  }

  /** Discard an outstanding OTP without verifying — used on logout / status reset. */
  async clear(purpose: OtpPurpose, identifier: string): Promise<void> {
    await this.store.delete(purpose, identifier);
  }
}
