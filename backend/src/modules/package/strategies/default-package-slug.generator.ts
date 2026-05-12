import { Injectable } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { ISlugGenerator } from '../../agency/interfaces/slug-generator.interface';
import { PACKAGE_DEFAULTS } from '../constants/package.constants';

/**
 * DefaultPackageSlugGenerator — package slug derivation, identical algorithm
 * to the agency slug generator but bound to package-specific bounds.
 *
 * Reuses the agency `ISlugGenerator` interface — slug semantics are stable
 * across both entities and there is no value in maintaining two interfaces.
 */
@Injectable()
export class DefaultPackageSlugGenerator implements ISlugGenerator {
  async generate(
    name: string,
    isTaken: (candidate: string) => Promise<boolean>,
  ): Promise<string> {
    const base = this.normalize(name);
    if (!base) {
      throw ApiError.fromDefinition(Errors.PACKAGE_SLUG_TAKEN, {
        details: 'Package title does not contain any URL-safe characters.',
      });
    }
    if (!(await isTaken(base))) return base;

    for (let attempt = 2; attempt <= PACKAGE_DEFAULTS.SLUG_COLLISION_RETRIES; attempt++) {
      const candidate = `${base}-${attempt}`;
      if (!(await isTaken(candidate))) return candidate;
    }
    throw ApiError.fromDefinition(Errors.PACKAGE_SLUG_TAKEN, {
      details: `Could not derive a unique slug from "${name}" after ${PACKAGE_DEFAULTS.SLUG_COLLISION_RETRIES} attempts.`,
    });
  }

  private normalize(value: string): string {
    return value
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, PACKAGE_DEFAULTS.MAX_SLUG_LENGTH);
  }
}
