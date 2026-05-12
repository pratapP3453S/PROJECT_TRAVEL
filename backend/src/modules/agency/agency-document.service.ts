import { Injectable, Logger } from '@nestjs/common';
import {
  AgencyDocument,
  AgencyDocumentStatus,
  AgencyDocumentType,
  AgencyStatus,
} from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { NotificationService } from '../notification/notification.service';
import { AgencyDocumentRepository } from './agency-document.repository';
import { AgencyRepository } from './agency.repository';
import { AgencyService } from './agency.service';

/**
 * AgencyDocumentService — orchestrates the document lifecycle:
 *
 *   upload (owner)            → status = PENDING_REVIEW (auto)
 *   review (admin: APPROVE)   → status = APPROVED
 *   review (admin: REJECT)    → status = REJECTED + reviewerNotes (cause)
 *
 * Side-effects:
 *   • After every review, NotificationService notifies the owner.
 *   • After every review, AgencyDocumentService re-evaluates whether the
 *     agency now meets its required-doc set. If so AND the agency is still
 *     PENDING_VERIFICATION, the Agency is auto-promoted to VERIFIED.
 *
 * The "required documents" list is hard-coded here (REQUIRED_TYPES). Promote
 * to env / config service when the rules become per-region or per-tier.
 */
@Injectable()
export class AgencyDocumentService {
  private readonly logger = new Logger(AgencyDocumentService.name);

  /** Documents an agency MUST have approved before auto-promotion to VERIFIED. */
  private static readonly REQUIRED_TYPES: AgencyDocumentType[] = [
    AgencyDocumentType.PAN,
    AgencyDocumentType.BUSINESS_REGISTRATION,
    AgencyDocumentType.BANK_PROOF,
  ];

  constructor(
    private readonly documentRepository: AgencyDocumentRepository,
    private readonly agencyRepository: AgencyRepository,
    private readonly agencyService: AgencyService,
    private readonly notifications: NotificationService,
  ) {}

  /**
   * Owner-initiated upload. Re-uploading the same `type` for the same agency
   * upserts the row (resets status to PENDING_REVIEW, clears prior reviewer
   * notes) so the workflow recovers cleanly from rejections.
   */
  async upload(
    ownerId: string,
    type: AgencyDocumentType,
    fileUrl: string,
  ): Promise<AgencyDocument> {
    const agency = await this.agencyService.findByOwner(ownerId);
    const doc = await this.documentRepository.upsertForAgency(agency.id, type, fileUrl);
    this.logger.log(`Agency document uploaded: agency=${agency.id} type=${type}`);
    return doc;
  }

  /** Lists every document the caller's agency has uploaded. */
  async listMine(ownerId: string): Promise<AgencyDocument[]> {
    const agency = await this.agencyService.findByOwner(ownerId);
    return this.documentRepository.findByAgency(agency.id);
  }

  /** Admin: list all documents for an arbitrary agency. */
  async listForAgency(agencyId: string): Promise<AgencyDocument[]> {
    return this.documentRepository.findByAgency(agencyId);
  }

  /**
   * Admin review: sets the document's terminal status, notifies the owner,
   * and re-evaluates the parent agency's verification state.
   */
  async review(
    documentId: string,
    reviewerId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewerNotes?: string,
  ): Promise<AgencyDocument> {
    const doc = await this.documentRepository.findActiveById(documentId);
    if (!doc) throw ApiError.fromDefinition(Errors.AGENCY_DOCUMENT_NOT_FOUND);
    if (doc.status !== AgencyDocumentStatus.PENDING_REVIEW) {
      throw ApiError.fromDefinition(Errors.AGENCY_DOCUMENT_INVALID_STATUS, {
        details: `Document is in ${doc.status}; only PENDING_REVIEW documents can be reviewed.`,
      });
    }

    const updated = await this.documentRepository.review(
      documentId,
      decision === 'APPROVED'
        ? AgencyDocumentStatus.APPROVED
        : AgencyDocumentStatus.REJECTED,
      reviewerId,
      reviewerNotes,
    );

    // Notify the owner — emails are best-effort; log on failure but do not
    // back the review out (the decision is already persisted).
    const agency = await this.agencyRepository.findActiveById(doc.agencyId);
    if (agency) {
      const owner = await this.agencyRepository['prisma'].user.findUnique({
        where: { id: agency.ownerId },
        select: { email: true, firstName: true },
      });
      if (owner) {
        try {
          await this.notifications.sendAgencyDocumentReviewed({
            to: owner.email,
            firstName: owner.firstName,
            documentType: updated.type,
            status: decision,
            reviewerNotes,
          });
        } catch (err) {
          this.logger.warn(
            `Document-review notification failed for agency=${agency.id}`,
            err as Error,
          );
        }
      }
      // Agency-level promotion only happens on APPROVED — REJECTED never moves
      // the agency status (admin still has full control via the agency setStatus route).
      if (decision === 'APPROVED' && agency.status === AgencyStatus.PENDING_VERIFICATION) {
        await this.maybePromoteAgency(agency.id);
      }
    }

    this.logger.log(
      `Agency document reviewed: id=${documentId} decision=${decision} reviewer=${reviewerId}`,
    );
    return updated;
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  /**
   * Auto-promotes a PENDING agency to VERIFIED when every REQUIRED_TYPES
   * document is APPROVED. Manual admin review remains the alternative path
   * (`PATCH /agencies/:id/status`).
   */
  private async maybePromoteAgency(agencyId: string): Promise<void> {
    const docs = await this.documentRepository.findByAgency(agencyId);
    const approvedTypes = new Set(
      docs
        .filter((d) => d.status === AgencyDocumentStatus.APPROVED)
        .map((d) => d.type),
    );
    const allApproved = AgencyDocumentService.REQUIRED_TYPES.every((t) =>
      approvedTypes.has(t),
    );
    if (!allApproved) return;

    await this.agencyService.setStatus(agencyId, AgencyStatus.VERIFIED);
    this.logger.log(`Agency ${agencyId} auto-verified — required documents approved.`);
  }
}
