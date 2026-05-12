import { Module } from '@nestjs/common';
import { JobsModule } from '../../jobs/jobs.module';
import { AgencyModule } from '../agency/agency.module';
import { AdminJobsController } from './admin-jobs.controller';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/**
 * AdminModule — back-office surface.
 *
 * Two controllers:
 *   AdminController     — dashboard counts + agency moderation queue
 *   AdminJobsController — manual cron triggers + queue inspection / retry
 *
 * Imports:
 *   AgencyModule.forRoot — admin moderation calls into AgencyService.
 *   JobsModule           — admin-jobs controller injects CronService +
 *                          QueueMonitorService.
 *
 * NotificationService and WalletService come from their @Global modules.
 *
 * Extension: when sub-admin types land (PACKAGE_ADMIN, AGENCY_ADMIN, …),
 * introduce an `IAdminPermissionStrategy` and check it in each handler —
 * never inline the permission logic.
 */
@Module({
  imports: [AgencyModule.forRoot(), JobsModule],
  controllers: [AdminController, AdminJobsController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
