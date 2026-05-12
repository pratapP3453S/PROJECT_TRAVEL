import { Injectable } from '@nestjs/common';
import { Agency } from '@prisma/client';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { IPackagePublishPolicy } from '../interfaces/publish-policy.interface';

/**
 * VerifiedAgencyPublishPolicy — default IPackagePublishPolicy.
 *
 * An agency must be `VERIFIED` before it can create or publish packages.
 * This is the production gate that protects travelers from unvetted listings.
 */
@Injectable()
export class VerifiedAgencyPublishPolicy implements IPackagePublishPolicy {
  assertCanPublish(agency: Agency): void {
    if (agency.status !== 'VERIFIED') {
      throw ApiError.fromDefinition(Errors.AGENCY_NOT_VERIFIED);
    }
  }
}
