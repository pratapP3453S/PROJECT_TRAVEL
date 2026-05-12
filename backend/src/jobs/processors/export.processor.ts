import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';
import { ExportService } from '../../modules/export/export.service';
import { PrismaService } from '../../database/prisma/prisma.service';

@Processor(QUEUE_NAMES.EXPORT)
export class ExportProcessor {
  private readonly logger = new Logger(ExportProcessor.name);

  constructor(
    private readonly exportService: ExportService,
    private readonly prisma: PrismaService,
  ) {}

  @Process(JOB_NAMES.EXPORT_CSV)
  async handleCsvExport(job: Job<{ exportJobId: string }>) {
    this.logger.log(`Processing CSV export job ${job.data.exportJobId}`);
    await this.exportService.processJob(job.data.exportJobId, this.prisma);
  }

  @Process(JOB_NAMES.EXPORT_EXCEL)
  async handleExcelExport(job: Job<{ exportJobId: string }>) {
    this.logger.log(`Processing Excel export job ${job.data.exportJobId}`);
    await this.exportService.processJob(job.data.exportJobId, this.prisma);
  }
}
