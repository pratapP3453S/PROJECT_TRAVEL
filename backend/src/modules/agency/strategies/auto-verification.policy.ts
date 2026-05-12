import { Injectable } from '@nestjs/common';
import { AgencyStatus } from '@prisma/client';
import { IAgencyVerificationPolicy } from '../interfaces/agency-verification-policy.interface';

/**
 * AutoVerificationPolicy — development convenience.
 *
 * Marks every newly created agency as VERIFIED immediately so local dev does
 * not require an admin tool round-trip before packages can be created. Allows
 * any transition (admin remains in control) — never enable in production.
 */
@Injectable()
export class AutoVerificationPolicy implements IAgencyVerificationPolicy {
  initialStatus(): AgencyStatus {
    return AgencyStatus.VERIFIED;
  }

  canTransition(from: AgencyStatus, to: AgencyStatus): boolean {
    return from !== to;
  }
}
