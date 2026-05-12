import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role, WalletOwnerType, WalletTransactionCategory } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { CronService } from '../../jobs/cron.service';
import { QueueMonitorService } from '../../jobs/queue-monitor.service';
import { WalletService } from '../wallet/wallet.service';
import { PLATFORM_WALLET_OWNER_ID } from '../wallet/constants/wallet.constants';

/**
 * AdminJobsController — back-office endpoints for triggering and inspecting
 * the BullMQ + cron pipeline. Useful in development to exercise flows without
 * waiting for a 1st-of-month cron tick.
 *
 * Routes:
 *   POST /admin/jobs/test/subscription-deduction   trigger the monthly sweep
 *   POST /admin/jobs/test/package-expiration       trigger the hourly sweep
 *   POST /admin/jobs/test/wallet-settlement        manual platform wallet adjustment
 *
 *   GET  /admin/queues/status                      per-queue counts
 *   GET  /admin/queues/failed                      latest failed jobs
 *   POST /admin/queues/:queue/retry/:jobId         retry one failed job
 */
@ApiTags('Admin / Jobs')
@ApiBearerAuth('JWT-auth')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class AdminJobsController {
  constructor(
    private readonly cronService: CronService,
    private readonly queueMonitor: QueueMonitorService,
    private readonly walletService: WalletService,
  ) {}

  // ─── Manual job triggers ───────────────────────────────────────────────

  @Post('jobs/test/subscription-deduction')
  @HttpCode(202)
  @ApiOperation({ summary: '[Admin] Trigger the monthly subscription deduction sweep' })
  async triggerSubscriptionDeduction() {
    const result = await this.cronService.runSubscriptionDeductionPass();
    return AppResponse.fromDefinition(Responses.JOB_TRIGGERED, result);
  }

  @Post('jobs/test/package-expiration')
  @HttpCode(202)
  @ApiOperation({ summary: '[Admin] Trigger the package-expiration sweep' })
  async triggerPackageExpiration() {
    const result = await this.cronService.runPackageExpiration();
    return AppResponse.fromDefinition(Responses.JOB_TRIGGERED, result);
  }

  /**
   * Wallet settlement = a manual reconcile + a tiny PLATFORM ADJUSTMENT to
   * prove the ledger is healthy. Used as a smoke test from the admin UI.
   */
  @Post('jobs/test/analytics-snapshot')
  @HttpCode(202)
  @ApiOperation({ summary: '[Admin] Trigger the daily analytics snapshot sweep' })
  async triggerAnalyticsSnapshot() {
    const result = await this.cronService.runAnalyticsSnapshot();
    return AppResponse.fromDefinition(Responses.JOB_TRIGGERED, result);
  }

  @Post('jobs/test/wallet-settlement')
  @HttpCode(202)
  @ApiOperation({ summary: '[Admin] Run a wallet reconciliation pass' })
  async triggerWalletSettlement() {
    const wallet = await this.walletService.platformWallet();
    const reconciled = await this.walletService.reconcile(wallet.id);
    // Optional ADJUSTMENT row so the admin can SEE the test happened.
    if (Number(reconciled.drift) === 0) {
      await this.walletService.credit(WalletOwnerType.PLATFORM, PLATFORM_WALLET_OWNER_ID, {
        amount: 0,
        category: WalletTransactionCategory.ADJUSTMENT,
        referenceType: 'WALLET_SETTLEMENT',
        referenceId: `manual-${Date.now()}`,
        description: 'Manual settlement check — no drift.',
      });
    }
    return AppResponse.fromDefinition(Responses.JOB_TRIGGERED, reconciled);
  }

  // ─── Queue inspection ──────────────────────────────────────────────────

  @Get('queues/status')
  @ApiOperation({ summary: '[Admin] Per-queue counts' })
  async queueStatus() {
    const data = await this.queueMonitor.statusAll();
    return AppResponse.fromDefinition(Responses.QUEUE_STATUS_FETCHED, data);
  }

  @Get('queues/failed')
  @ApiOperation({ summary: '[Admin] Recent failed jobs across queues' })
  async failedJobs(@Query('perQueue') perQueue?: string) {
    const data = await this.queueMonitor.listFailed(perQueue ? Number(perQueue) : 25);
    return AppResponse.fromDefinition(Responses.QUEUE_STATUS_FETCHED, data);
  }

  @Post('queues/:queue/retry/:jobId')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Retry a single failed job' })
  async retryJob(@Param('queue') queue: string, @Param('jobId') jobId: string) {
    const data = await this.queueMonitor.retry(queue, jobId);
    return AppResponse.fromDefinition(Responses.QUEUE_JOB_RETRIED, data);
  }
}
