import { BullModule } from '@nestjs/bull';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { QUEUE_NAMES } from '../common/constants/app.constants';
import { AgencyModule } from '../modules/agency/agency.module';
import { AnalyticsModule } from '../modules/analytics/analytics.module';
import { ExportModule } from '../modules/export/export.module';
import { InvoiceModule } from '../modules/invoice/invoice.module';
import { SubscriptionModule } from '../modules/subscription/subscription.module';
import { CronService } from './cron.service';
import { AnalyticsProcessor } from './processors/analytics.processor';
import { EmailProcessor } from './processors/email.processor';
import { ExportProcessor } from './processors/export.processor';
import { InvoiceProcessor } from './processors/invoice.processor';
import { PackageProcessor } from './processors/package.processor';
import { SubscriptionProcessor } from './processors/subscription.processor';
import { WalletProcessor } from './processors/wallet.processor';
import { AnalyticsQueue } from './queues/analytics.queue';
import { EmailQueue } from './queues/email.queue';
import { ExportQueue } from './queues/export.queue';
import { InvoiceQueue } from './queues/invoice.queue';
import { PackageQueue } from './queues/package.queue';
import { SubscriptionQueue } from './queues/subscription.queue';
import { WalletQueue } from './queues/wallet.queue';
import { QueueMonitorService } from './queue-monitor.service';

/**
 * JobsModule — BullMQ + NestJS Schedule infrastructure.
 *
 * Wiring:
 *   • BullModule.forRootAsync     — Redis connection + global retry defaults.
 *   • BullModule.registerQueue    — every QUEUE_NAMES entry.
 *   • ScheduleModule.forRoot      — enables @Cron decorators in CronService.
 *
 * Producers (queues/) are exported so feature modules can inject them. The
 * Bull runtime discovers Processors automatically by `@Processor(...)`, so
 * they don't need explicit exports.
 *
 * `CronService` enumerates work and enqueues jobs; processors do the actual
 * work. Splitting the two means retries + backoff are per-job, not per-tick.
 *
 * Cross-module imports:
 *   AgencyModule.forRoot       — needed by SubscriptionService & friends
 *                                (already a dependency via SubscriptionModule).
 *   SubscriptionModule.forRoot — SubscriptionProcessor injects SubscriptionService.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('redis.host', 'localhost'),
          port: configService.get<number>('redis.port', 6379),
          password: configService.get<string>('redis.password') || undefined,
          db: configService.get<number>('redis.db', 0),
        },
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 50,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
        },
      }),
    }),
    BullModule.registerQueue(
      { name: QUEUE_NAMES.EMAIL },
      { name: QUEUE_NAMES.UPLOAD },
      { name: QUEUE_NAMES.NOTIFICATION },
      { name: QUEUE_NAMES.SUBSCRIPTION },
      { name: QUEUE_NAMES.WALLET },
      { name: QUEUE_NAMES.PACKAGE },
      { name: QUEUE_NAMES.PAYMENT },
      { name: QUEUE_NAMES.EXPORT },
      { name: QUEUE_NAMES.ANALYTICS },
      { name: QUEUE_NAMES.INVOICE },
    ),
    ScheduleModule.forRoot(),
    AgencyModule.forRoot(),
    SubscriptionModule.forRoot(),
    AnalyticsModule.forRoot(),
    ExportModule.forRoot(),
    InvoiceModule.forRoot(),
  ],
  providers: [
    // Producers
    EmailQueue,
    SubscriptionQueue,
    WalletQueue,
    PackageQueue,
    ExportQueue,
    AnalyticsQueue,
    InvoiceQueue,
    // Processors
    EmailProcessor,
    SubscriptionProcessor,
    WalletProcessor,
    PackageProcessor,
    ExportProcessor,
    AnalyticsProcessor,
    InvoiceProcessor,
    // Cross-cutting
    CronService,
    QueueMonitorService,
  ],
  exports: [
    BullModule,
    EmailQueue,
    SubscriptionQueue,
    WalletQueue,
    PackageQueue,
    ExportQueue,
    AnalyticsQueue,
    InvoiceQueue,
    CronService,
    QueueMonitorService,
  ],
})
export class JobsModule {}
