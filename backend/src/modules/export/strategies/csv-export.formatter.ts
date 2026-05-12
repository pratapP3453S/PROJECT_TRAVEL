import { Injectable } from '@nestjs/common';
import { ExportRequest, ExportResult } from '../interfaces/export.interface';
import { IExportFormatter } from '../interfaces/export-formatter.interface';

/**
 * CsvExportFormatter — streams rows into RFC-4180 CSV via fast-csv.
 * Lazily requires fast-csv so the module can boot without the package if Excel is active.
 */
@Injectable()
export class CsvExportFormatter implements IExportFormatter {
  readonly formatType = 'csv';

  async format(request: ExportRequest): Promise<ExportResult> {
    // Dynamic import keeps the cold boot fast when the provider is not 'csv'.
    const { format: formatCsv } = await import('@fast-csv/format');

    const headers = request.columns.map((c) => c.header);
    const keys = request.columns.map((c) => c.key);

    const chunks: Buffer[] = [];

    await new Promise<void>((resolve, reject) => {
      const stream = formatCsv({ headers });
      stream.on('data', (chunk: Buffer) =>
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
      );
      stream.on('end', () => resolve());
      stream.on('error', reject);

      for (const row of request.rows) {
        const mapped: Record<string, unknown> = {};
        keys.forEach((k, i) => {
          mapped[headers[i]] = row[k] ?? '';
        });
        stream.write(mapped);
      }
      stream.end();
    });

    return {
      buffer: Buffer.concat(chunks),
      mimeType: 'text/csv',
      extension: 'csv',
    };
  }
}
