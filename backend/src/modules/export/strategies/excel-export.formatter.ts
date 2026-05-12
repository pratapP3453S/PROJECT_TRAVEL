import { Injectable } from '@nestjs/common';
import { ExportRequest, ExportResult } from '../interfaces/export.interface';
import { IExportFormatter } from '../interfaces/export-formatter.interface';

/**
 * ExcelExportFormatter — produces xlsx workbooks via ExcelJS.
 * Lazy import keeps cold-boot fast when CSV mode is active.
 */
@Injectable()
export class ExcelExportFormatter implements IExportFormatter {
  readonly formatType = 'excel';

  async format(request: ExportRequest): Promise<ExportResult> {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(request.label.slice(0, 31));

    // Header row with bold + background
    sheet.columns = request.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: Math.max(c.header.length + 4, 14),
    }));

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' }, // indigo-600
    };
    headerRow.commit();

    for (const row of request.rows) {
      sheet.addRow(row);
    }

    // Freeze header
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      buffer,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: 'xlsx',
    };
  }
}
