import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { PackageStatus } from '@prisma/client';
import { Job } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';
import { PrismaService } from '../../database/prisma/prisma.service';

/**
 * PackageProcessor — consumes the package-queue.
 *
 * PACKAGE_EXPIRATION_SWEEP scans every PUBLISHED package whose `expiresAt`
 * has elapsed and flips the status to ARCHIVED. The package model holds the
 * computed `expiresAt` at publish-time (PackageService.create) so the sweep
 * is a single indexed `updateMany` regardless of subscription churn.
 */
@Processor(QUEUE_NAMES.PACKAGE)
export class PackageProcessor {
  private readonly logger = new Logger('Worker:Package');

  constructor(private readonly prisma: PrismaService) {}

  @Process(JOB_NAMES.PACKAGE_EXPIRATION_SWEEP)
  async handleExpirationSweep(_job: Job<unknown>): Promise<void> {
    const now = new Date();
    const result = await this.prisma.package.updateMany({
      where: {
        status: PackageStatus.PUBLISHED,
        expiresAt: { lt: now },
        deletedAt: null,
      },
      data: { status: PackageStatus.ARCHIVED },
    });
    this.logger.log(`Package expiration sweep archived count=${result.count}`);
  }
}
