import { Injectable } from '@nestjs/common';
import { AgencyStatus } from '@prisma/client';
import { IAgencyVerificationPolicy } from '../interfaces/agency-verification-policy.interface';

/**
 * ManualVerificationPolicy — the production-default policy.
 *
 * Lifecycle:
 *   created   → PENDING_VERIFICATION
 *   admin OK  → VERIFIED
 *   admin no  → REJECTED  (terminal until re-application)
 *   abuse     → SUSPENDED (reversible to VERIFIED)
 *
 * Allowed transition table:
 *
 *   from \ to             | PENDING | VERIFIED | REJECTED | SUSPENDED |
 *   ----------------------|---------|----------|----------|-----------|
 *   PENDING_VERIFICATION  |   —     |   ✔      |   ✔      |    —      |
 *   VERIFIED              |   —     |   —      |   —      |    ✔      |
 *   REJECTED              |   ✔     |   —      |   —      |    —      |
 *   SUSPENDED             |   —     |   ✔      |   —      |    —      |
 */
@Injectable()
export class ManualVerificationPolicy implements IAgencyVerificationPolicy {
  private static readonly TRANSITIONS: Record<AgencyStatus, AgencyStatus[]> = {
    PENDING_VERIFICATION: [AgencyStatus.VERIFIED, AgencyStatus.REJECTED],
    VERIFIED: [AgencyStatus.SUSPENDED],
    REJECTED: [AgencyStatus.PENDING_VERIFICATION],
    SUSPENDED: [AgencyStatus.VERIFIED],
  };

  initialStatus(): AgencyStatus {
    return AgencyStatus.PENDING_VERIFICATION;
  }

  canTransition(from: AgencyStatus, to: AgencyStatus): boolean {
    return ManualVerificationPolicy.TRANSITIONS[from]?.includes(to) ?? false;
  }
}
