import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { QUEUE_NAMES } from '../../common/constants/app.constants';
import { EXPORT_FORMATTER, ExportFormatterMode } from './constants/export.constants';
import { IExportFormatter } from './interfaces/export-formatter.interface';
import { CsvExportFormatter } from './strategies/csv-export.formatter';
import { ExcelExportFormatter } from './strategies/excel-export.formatter';
import { ExportController } from './export.controller';
import { ExportRepository } from './export.repository';
import { ExportService } from './export.service';

/**
 * Export formatter registry — OCP extension point.
 *
 * Adding a new format (e.g. Parquet, ODS):
 *   1. Implement IExportFormatter in ./strategies/<name>-export.formatter.ts
 *   2. Add one entry to FORMATTER_REGISTRY below.
 *
 * ExportService and ExportProcessor stay untouched.
 */
type FormatterClass = Type<IExportFormatter>;

const FORMATTER_REGISTRY: Record<ExportFormatterMode, FormatterClass> = {
  csv: CsvExportFormatter,
  excel: ExcelExportFormatter,
};

@Module({})
export class ExportModule {
  static forRoot(): DynamicModule {
    // Default = csv; set EXPORT_FORMATTER_MODE=excel for xlsx output
    const mode = (process.env.EXPORT_FORMATTER_MODE || 'csv') as ExportFormatterMode;
    const FormatterClass = FORMATTER_REGISTRY[mode];
    if (!FormatterClass) {
      throw new Error(
        `ExportModule: no formatter for EXPORT_FORMATTER_MODE="${mode}". ` +
          `Supported: ${Object.keys(FORMATTER_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      ExportRepository,
      ExportService,
      FormatterClass,
      { provide: EXPORT_FORMATTER, useExisting: FormatterClass },
    ];

    return {
      module: ExportModule,
      imports: [BullModule.registerQueue({ name: QUEUE_NAMES.EXPORT })],
      controllers: [ExportController],
      providers,
      exports: [ExportService, ExportRepository],
    };
  }

  static register(): DynamicModule {
    return ExportModule.forRoot();
  }
}
