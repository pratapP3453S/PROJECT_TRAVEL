import { ExportRequest, ExportResult } from './export.interface';

/**
 * IExportFormatter — the OCP extension contract for data serialization.
 *
 * Implement this interface to add a new output format without touching
 * ExportService or ExportProcessor.
 */
export interface IExportFormatter {
  readonly formatType: string;
  /** Serialize rows into a downloadable buffer. */
  format(request: ExportRequest): Promise<ExportResult>;
}
