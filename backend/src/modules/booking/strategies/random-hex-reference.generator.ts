import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { BOOKING_DEFAULTS } from '../constants/booking.constants';
import { IBookingReferenceGenerator } from '../interfaces/booking-reference-generator.interface';

/**
 * RandomHexReferenceGenerator — default IBookingReferenceGenerator.
 *
 * Format: `TRP-` + N upper-case hex chars derived from `BOOKING_DEFAULTS.REFERENCE_BYTES`.
 * Default 3 bytes → 6 chars → ~16 million unique values per prefix.
 *
 * Collisions are exceedingly unlikely at MVP scale, and the DB unique
 * constraint catches the rare bad day. If reference exhaustion ever becomes
 * a concern, swap to a date-prefixed generator via the registry.
 */
@Injectable()
export class RandomHexReferenceGenerator implements IBookingReferenceGenerator {
  generate(): string {
    return `TRP-${randomBytes(BOOKING_DEFAULTS.REFERENCE_BYTES).toString('hex').toUpperCase()}`;
  }
}
