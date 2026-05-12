import { AgencyStatus } from '@prisma/client';

/**
 * IAgencyVerificationPolicy — strategy that decides the lifecycle status an
 * agency record should be created with, and which transitions an admin may
 * later perform.
 *
 * Why a strategy?
 *  Agencies follow different verification regimes in different deployments —
 *  manual review (default for production), auto-approval (development), KYC-
 *  driven (future). Hard-coding the choice in AgencyService would force every
 *  new mode to edit that service. A strategy lets us swap the behaviour by
 *  binding a different class to AGENCY_VERIFICATION_POLICY in AgencyModule.
 *
 * Implementations: see ./../strategies/*-verification.policy.ts
 */
export interface IAgencyVerificationPolicy {
  /**
   * Initial status to persist when a brand-new Agency record is created.
   * Manual policy → PENDING_VERIFICATION; auto policy → VERIFIED.
   */
  initialStatus(): AgencyStatus;

  /**
   * Whether an admin may transition an existing agency from `from` → `to`.
   * Used by AgencyService.setStatus() before delegating to the repository.
   */
  canTransition(from: AgencyStatus, to: AgencyStatus): boolean;
}
