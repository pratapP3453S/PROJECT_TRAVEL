import { DocumentFormat, DocumentType } from '@prisma/client';

export interface ExportColumn {
  key: string;
  header: string;
}

export interface ExportRequest {
  jobId: string;
  type: DocumentType;
  format: DocumentFormat;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  label: string;
}

export interface ExportResult {
  buffer: Buffer;
  mimeType: string;
  extension: string;
}

export interface CreateExportJobDto {
  type: DocumentType;
  format: DocumentFormat;
  filters?: Record<string, unknown>;
}

export interface ExportJobRow {
  id: string;
  type: DocumentType;
  format: DocumentFormat;
  status: string;
  label: string | null;
  documentId: string | null;
  createdAt: Date;
  completedAt: Date | null;
  errorMessage: string | null;
}
