import { Injectable } from '@nestjs/common';
import { DocumentFormat, DocumentType, ExportJob, ExportJobStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class ExportRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(params: {
    requestedById: string;
    type: DocumentType;
    format: DocumentFormat;
    filters?: Record<string, unknown>;
  }): Promise<ExportJob> {
    return this.prisma.exportJob.create({
      data: {
        requestedById: params.requestedById,
        type: params.type,
        format: params.format,
        filters: (params.filters ?? null) as Prisma.InputJsonValue,
        status: ExportJobStatus.QUEUED,
      },
    });
  }

  findById(id: string): Promise<ExportJob | null> {
    return this.prisma.exportJob.findUnique({ where: { id } });
  }

  findByUser(userId: string, limit = 20): Promise<ExportJob[]> {
    return this.prisma.exportJob.findMany({
      where: { requestedById: userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  markProcessing(id: string): Promise<ExportJob> {
    return this.prisma.exportJob.update({
      where: { id },
      data: { status: ExportJobStatus.PROCESSING },
    });
  }

  markCompleted(id: string, documentId: string): Promise<ExportJob> {
    return this.prisma.exportJob.update({
      where: { id },
      data: {
        status: ExportJobStatus.COMPLETED,
        documentId,
        completedAt: new Date(),
      },
    });
  }

  markFailed(id: string, error: string): Promise<ExportJob> {
    return this.prisma.exportJob.update({
      where: { id },
      data: {
        status: ExportJobStatus.FAILED,
        errorMessage: error,
        completedAt: new Date(),
      },
    });
  }

  // ── GeneratedDocument helpers ─────────────────────────────────────────────

  createDocument(params: {
    type: DocumentType;
    format: DocumentFormat;
    ownerId: string;
    ownerType: string;
    label: string;
    storageKey: string;
    sizeBytes?: number;
    expiresAt?: Date;
  }) {
    return this.prisma.generatedDocument.create({ data: params });
  }

  findDocumentById(id: string) {
    return this.prisma.generatedDocument.findUnique({ where: { id } });
  }
}
