import { Injectable } from '@nestjs/common';
import {
  AgencyDocument,
  AgencyDocumentStatus,
  AgencyDocumentType,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BaseRepository } from '../../database/repositories/base.repository';

/**
 * AgencyDocumentRepository — data access for the verification artefacts an
 * agency owner uploads (PAN, business registration, bank proof, …).
 *
 * Soft-delete: `deletedAt` is honoured on every read; the unique
 * `(agencyId, type)` constraint means re-uploading a rejected document
 * upserts the existing row rather than creating duplicates.
 *
 * Inherits BaseRepository<AgencyDocument>.
 */
@Injectable()
export class AgencyDocumentRepository extends BaseRepository<AgencyDocument> {
  protected readonly modelName = 'agencyDocument';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async findActiveById(id: string): Promise<AgencyDocument | null> {
    return this.prisma.agencyDocument.findFirst({ where: { id, deletedAt: null } });
  }

  async findByAgency(agencyId: string): Promise<AgencyDocument[]> {
    return this.prisma.agencyDocument.findMany({
      where: { agencyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByAgencyAndType(
    agencyId: string,
    type: AgencyDocumentType,
  ): Promise<AgencyDocument | null> {
    return this.prisma.agencyDocument.findFirst({
      where: { agencyId, type, deletedAt: null },
    });
  }

  async upsertForAgency(
    agencyId: string,
    type: AgencyDocumentType,
    fileUrl: string,
  ): Promise<AgencyDocument> {
    return this.prisma.agencyDocument.upsert({
      where: { agencyId_type: { agencyId, type } },
      create: { agencyId, type, fileUrl, status: AgencyDocumentStatus.PENDING_REVIEW },
      update: {
        fileUrl,
        status: AgencyDocumentStatus.PENDING_REVIEW,
        reviewerNotes: null,
        reviewedById: null,
        reviewedAt: null,
        deletedAt: null,
      },
    });
  }

  async review(
    id: string,
    decision: AgencyDocumentStatus,
    reviewerId: string,
    reviewerNotes?: string,
  ): Promise<AgencyDocument> {
    return this.prisma.agencyDocument.update({
      where: { id },
      data: {
        status: decision,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewerNotes,
      },
    });
  }

  /**
   * Returns a paginated list of agencies that have at least one document still
   * in PENDING_REVIEW. Used by the admin dashboard.
   */
  async pendingReviewCount(agencyId: string): Promise<number> {
    return this.prisma.agencyDocument.count({
      where: { agencyId, status: AgencyDocumentStatus.PENDING_REVIEW, deletedAt: null },
    });
  }
}
