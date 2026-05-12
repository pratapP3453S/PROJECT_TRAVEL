export type DocumentFormat = 'PDF' | 'CSV' | 'EXCEL';
export type DocumentType =
  | 'BOOKING_INVOICE'
  | 'AGENCY_REPORT'
  | 'PACKAGE_EXPORT'
  | 'ANALYTICS_EXPORT'
  | 'PLATFORM_REPORT';
export type ExportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface ExportJob {
  id: string;
  type: DocumentType;
  format: DocumentFormat;
  status: ExportJobStatus;
  filters: Record<string, unknown> | null;
  errorMessage: string | null;
  documentId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface CreateExportJobPayload {
  type: DocumentType;
  format: DocumentFormat;
  filters?: Record<string, unknown>;
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  BOOKING_INVOICE: 'Booking Invoice',
  AGENCY_REPORT: 'Agency Report',
  PACKAGE_EXPORT: 'Package Export',
  ANALYTICS_EXPORT: 'Analytics Export',
  PLATFORM_REPORT: 'Platform Report',
};

export const FORMAT_LABELS: Record<DocumentFormat, string> = {
  PDF: 'PDF',
  CSV: 'CSV',
  EXCEL: 'Excel',
};

export const STATUS_LABELS: Record<ExportJobStatus, string> = {
  QUEUED: 'Queued',
  PROCESSING: 'Processing…',
  COMPLETED: 'Ready',
  FAILED: 'Failed',
};
