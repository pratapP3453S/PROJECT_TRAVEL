import { Injectable } from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';
import { IOtpStore, StoredOtp } from '../interfaces/otp-store.interface';

/**
 * InMemoryOtpStore — default IOtpStore.
 *
 * Single-process, lost on restart. Acceptable for solo development, CI, and
 * test runners. Production deployments must switch to RedisOtpStore so OTPs
 * survive restarts and work across replicas.
 *
 * Implementation notes:
 *  • Keyed by `${purpose}:${identifier}` (identifier is typically the email).
 *  • An internal sweep on read removes expired records lazily — a periodic
 *    timer would be wasted overhead at MVP scale.
 *  • All operations are synchronous in practice but expose async signatures
 *    so swapping to Redis is a no-op for callers.
 */
@Injectable()
export class InMemoryOtpStore implements IOtpStore {
  readonly name = 'in-memory';
  private readonly store = new Map<string, StoredOtp>();

  async put(purpose: OtpPurpose, identifier: string, record: StoredOtp): Promise<void> {
    this.store.set(this.key(purpose, identifier), record);
  }

  async get(purpose: OtpPurpose, identifier: string): Promise<StoredOtp | null> {
    const k = this.key(purpose, identifier);
    const record = this.store.get(k);
    if (!record) return null;
    if (record.expiresAt <= Date.now()) {
      this.store.delete(k);
      return null;
    }
    return record;
  }

  async update(purpose: OtpPurpose, identifier: string, record: StoredOtp): Promise<void> {
    this.store.set(this.key(purpose, identifier), record);
  }

  async delete(purpose: OtpPurpose, identifier: string): Promise<void> {
    this.store.delete(this.key(purpose, identifier));
  }

  private key(purpose: OtpPurpose, identifier: string): string {
    return `${purpose}:${identifier.toLowerCase()}`;
  }
}
