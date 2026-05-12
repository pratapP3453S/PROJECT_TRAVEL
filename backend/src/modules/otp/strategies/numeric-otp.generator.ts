import { Injectable } from '@nestjs/common';
import { randomInt } from 'crypto';
import { IOtpGenerator } from '../interfaces/otp-generator.interface';

/**
 * Base implementation — generates a zero-padded numeric code of `length` digits.
 * Subclasses fix the length so the registry maps a single mode value to a
 * concrete class (and `Type<>` works at the DI layer).
 */
abstract class NumericOtpGenerator implements IOtpGenerator {
  protected abstract readonly length: number;

  generate(): string {
    const max = 10 ** this.length;
    const value = randomInt(0, max);
    return value.toString().padStart(this.length, '0');
  }
}

/** Numeric6Generator — default; 6-digit code (1 in 1,000,000). */
@Injectable()
export class Numeric6Generator extends NumericOtpGenerator {
  protected readonly length = 6;
}

/** Numeric4Generator — 4-digit code; weaker, reserved for SMS-constrained channels. */
@Injectable()
export class Numeric4Generator extends NumericOtpGenerator {
  protected readonly length = 4;
}
