import { Injectable } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { AGENCY_DEFAULTS } from '../constants/agency.constants';
import { ISlugGenerator } from '../interfaces/slug-generator.interface';

/**
 * DefaultSlugGenerator — ASCII-fold + lower-case + hyphenate, with collision
 * suffixing.
 *
 * Algorithm:
 *  1. Lower-case, NFKD-normalise (strips diacritics), ASCII-only.
 *  2. Replace any non-alphanumeric run with a single hyphen.
 *  3. Trim leading/trailing hyphens, cap length at MAX_SLUG_LENGTH.
 *  4. If the candidate is taken, append `-2`, `-3`, … up to
 *     SLUG_COLLISION_RETRIES; throw a ConflictError if every variant exists.
 *
 * Note: collision suffixing is bounded by an explicit retry budget so we never
 * sit in an unbounded loop hitting the DB if the slug space is genuinely full.
 */
@Injectable()
export class DefaultSlugGenerator implements ISlugGenerator {
  async generate(
    name: string,
    isTaken: (candidate: string) => Promise<boolean>,
  ): Promise<string> {
    const base = this.normalize(name);
    if (!base) {
      throw ApiError.fromDefinition(Errors.AGENCY_SLUG_TAKEN, {
        details: 'Agency name does not contain any URL-safe characters.',
      });
    }

    if (!(await isTaken(base))) return base;

    for (let attempt = 2; attempt <= AGENCY_DEFAULTS.SLUG_COLLISION_RETRIES; attempt++) {
      const candidate = `${base}-${attempt}`;
      if (!(await isTaken(candidate))) return candidate;
    }

    throw ApiError.fromDefinition(Errors.AGENCY_SLUG_TAKEN, {
      details: `Could not derive a unique slug from "${name}" after ${AGENCY_DEFAULTS.SLUG_COLLISION_RETRIES} attempts.`,
    });
  }

  private normalize(value: string): string {
    return value
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '') // strip diacritics
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, AGENCY_DEFAULTS.MAX_SLUG_LENGTH);
  }
}
