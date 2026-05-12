import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PackageQueue } from './queues/package.queue';
import { SubscriptionQueue } from './queues/subscription.queue';
import { AnalyticsQueue } from './queues/analytics.queue';
import { SubscriptionService } from '../modules/subscription/subscription.service';
import { PrismaService } from '../database/prisma/prisma.service';

/**
 * CronService — scheduled triggers.
 *
 * Each cron handler does ONE thing: enumerate work and enqueue per-item
 * BullMQ jobs. The actual work happens in the processors (so retries +
 * backoff + dead-letter handling are per-item, not per-cron-tick).
 *
 * Schedules:
 *   • 0 0 1 * *       — 1st of every month, 00:00 server time → subscription deduction sweep
 *   • EVERY_HOUR      — package expiration sweep
 *   • 0 3 * * *       — daily at 03:00 → analytics snapshots for all verified agencies + platform
 *
 * Manual triggers (admin testing) call the same `runX` methods directly so
 * the scheduled and manual paths share code.
 */
@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);

  constructor(
    private readonly subscriptionQueue: SubscriptionQueue,
    private readonly packageQueue: PackageQueue,
    private readonly subscriptionService: SubscriptionService,
    private readonly prisma: PrismaService,
    @Optional() private readonly analyticsQueue?: AnalyticsQueue,
  ) {}

  // ─── Scheduled ─────────────────────────────────────────────────────────

  /**
   * Monthly subscription deduction. Runs at 00:00 on the 1st of each month.
   * Implementation enumerates ACTIVE subscriptions whose `expiresAt` has
   * already elapsed and queues one deduction job per row.
   */
  @Cron('0 0 1 * *', { name: 'subscription-monthly-deduction' })
  async runMonthlyDeductionSweep(): Promise<{ enqueued: number }> {
    return this.runSubscriptionDeductionPass();
  }

  /** Hourly package-expiration sweep. */
  @Cron(CronExpression.EVERY_HOUR, { name: 'package-expiration-hourly' })
  async runHourlyPackageExpirationSweep(): Promise<{ enqueued: 1 }> {
    return this.runPackageExpiration();
  }

  // ─── Reusable triggers (used by admin testing endpoints) ───────────────

  async runSubscriptionDeductionPass(): Promise<{ enqueued: number }> {
    // Cutoff = now: anything whose ACTIVE expiry has already passed is due.
    const due = await this.subscriptionService.dueForChargeBefore(new Date());
    await Promise.all(due.map((s) => this.subscriptionQueue.enqueueDeduction(s.id)));
    this.logger.log(`Subscription deduction sweep — enqueued ${due.length} jobs.`);
    return { enqueued: due.length };
  }

  async runPackageExpiration(): Promise<{ enqueued: 1 }> {
    await this.packageQueue.enqueueExpirationSweep();
    return { enqueued: 1 };
  }

  // ─── Analytics snapshots ─────────────────────────────────────────────────

  /** Daily at 03:00 — snapshot analytics for all verified agencies + platform. */
  @Cron('0 3 * * *', { name: 'analytics-daily-snapshot' })
  async runDailyAnalyticsSnapshot(): Promise<{ agencies: number }> {
    return this.runAnalyticsSnapshot();
  }

  async runAnalyticsSnapshot(): Promise<{ agencies: number }> {
    if (!this.analyticsQueue) {
      this.logger.warn('AnalyticsQueue not wired — skipping analytics snapshot.');
      return { agencies: 0 };
    }
    const agencies = await this.prisma.agency.findMany({
      where: { status: 'VERIFIED' },
      select: { id: true },
    });
    await Promise.all(agencies.map((a: { id: string }) => this.analyticsQueue!.addAgencySnapshot(a.id)));
    await this.analyticsQueue.addPlatformSnapshot();
    this.logger.log(`Analytics snapshot enqueued for ${agencies.length} agencies + platform.`);
    return { agencies: agencies.length };
  }
}
