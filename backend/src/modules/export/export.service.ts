import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { join } from 'path';
import { mkdir, writeFile } from 'fs/promises';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { DocumentFormat, DocumentType } from '@prisma/client';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';
import { EXPORT_FORMATTER } from './constants/export.constants';
import { IExportFormatter } from './interfaces/export-formatter.interface';
import { CreateExportJobDto } from './interfaces/export.interface';
import { ExportRepository } from './export.repository';

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(
    private readonly repo: ExportRepository,
    @Inject(EXPORT_FORMATTER) private readonly formatter: IExportFormatter,
    @InjectQueue(QUEUE_NAMES.EXPORT) private readonly exportQueue: Queue,
  ) {}

  async requestExport(userId: string, dto: CreateExportJobDto) {
    const job = await this.repo.create({
      requestedById: userId,
      type: dto.type,
      format: dto.format,
      filters: dto.filters,
    });

    const jobName =
      dto.format === DocumentFormat.EXCEL ? JOB_NAMES.EXPORT_EXCEL : JOB_NAMES.EXPORT_CSV;

    await this.exportQueue.add(jobName, { exportJobId: job.id }, { jobId: job.id });
    this.logger.log(`Export job queued: ${job.id} (${dto.type}/${dto.format})`);
    return job;
  }

  async getMyJobs(userId: string) {
    return this.repo.findByUser(userId);
  }

  async getJob(id: string, userId: string) {
    const job = await this.repo.findById(id);
    if (!job || job.requestedById !== userId)
      throw new NotFoundException('Export job not found');
    return job;
  }

  /** Called by ExportProcessor — runs inside the worker process. */
  async processJob(exportJobId: string, prismaService: unknown): Promise<void> {
    await this.repo.markProcessing(exportJobId);
    const job = await this.repo.findById(exportJobId);
    if (!job) return;

    try {
      // Fetch rows based on job type
      const { columns, rows } = await this.fetchRows(job.type, job.filters as Record<string, unknown>, prismaService);
      const label = `${job.type.toLowerCase()}-export-${new Date().toISOString().slice(0, 10)}`;

      const result = await this.formatter.format({
        jobId: exportJobId,
        type: job.type,
        format: job.format,
        columns,
        rows,
        label,
      });

      // Store in local uploads directory (extension point: swap to S3 via UploadService)
      const uploadsDir = join(process.cwd(), 'uploads', 'exports');
      await mkdir(uploadsDir, { recursive: true });
      const filename = `${label}.${result.extension}`;
      const filePath = join(uploadsDir, filename);
      await writeFile(filePath, result.buffer);

      const doc = await this.repo.createDocument({
        type: job.type,
        format: job.format,
        ownerId: job.requestedById,
        ownerType: 'user',
        label,
        storageKey: `exports/${filename}`,
        sizeBytes: result.buffer.length,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      });

      await this.repo.markCompleted(exportJobId, doc.id);
      this.logger.log(`Export job completed: ${exportJobId}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.repo.markFailed(exportJobId, msg);
      this.logger.error(`Export job failed: ${exportJobId} — ${msg}`);
      throw err;
    }
  }

  private async fetchRows(
    type: DocumentType,
    filters: Record<string, unknown>,
    prismaService: unknown,
  ): Promise<{ columns: { key: string; header: string }[]; rows: Record<string, unknown>[] }> {
    const prisma = prismaService as any;

    if (type === DocumentType.PACKAGE_EXPORT) {
      const rows = await prisma.package.findMany({
        where: filters?.agencyId ? { agencyId: filters.agencyId as string } : {},
        select: {
          id: true, title: true, status: true, price: true, currency: true,
          groupSize: true, durationDays: true, publishedAt: true, createdAt: true,
        },
        take: 10000,
      });
      return {
        columns: [
          { key: 'id', header: 'ID' },
          { key: 'title', header: 'Title' },
          { key: 'status', header: 'Status' },
          { key: 'price', header: 'Price' },
          { key: 'currency', header: 'Currency' },
          { key: 'groupSize', header: 'Group Size' },
          { key: 'durationDays', header: 'Duration (Days)' },
          { key: 'publishedAt', header: 'Published At' },
          { key: 'createdAt', header: 'Created At' },
        ],
        rows,
      };
    }

    if (type === DocumentType.ANALYTICS_EXPORT) {
      const rows = await prisma.booking.findMany({
        where: {
          ...(filters?.agencyId ? { package: { agencyId: filters.agencyId as string } } : {}),
          createdAt: filters?.from
            ? { gte: new Date(filters.from as string), lte: new Date(filters.to as string) }
            : undefined,
        },
        select: {
          id: true, status: true, totalAmount: true, currency: true,
          groupSize: true, travelDate: true, createdAt: true,
          package: { select: { title: true } },
          user: { select: { email: true, firstName: true, lastName: true } },
        },
        take: 10000,
      });
      return {
        columns: [
          { key: 'id', header: 'Booking ID' },
          { key: 'packageTitle', header: 'Package' },
          { key: 'travelerEmail', header: 'Traveler Email' },
          { key: 'travelerName', header: 'Traveler Name' },
          { key: 'status', header: 'Status' },
          { key: 'totalAmount', header: 'Amount' },
          { key: 'currency', header: 'Currency' },
          { key: 'groupSize', header: 'Group Size' },
          { key: 'travelDate', header: 'Travel Date' },
          { key: 'createdAt', header: 'Created At' },
        ],
        rows: rows.map((b: any) => ({
          ...b,
          packageTitle: b.package?.title,
          travelerEmail: b.user?.email,
          travelerName: `${b.user?.firstName ?? ''} ${b.user?.lastName ?? ''}`.trim(),
        })),
      };
    }

    return { columns: [], rows: [] };
  }
}
