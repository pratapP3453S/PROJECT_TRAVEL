import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';
import { AnalyticsService } from '../../modules/analytics/analytics.service';

@Processor(QUEUE_NAMES.ANALYTICS)
export class AnalyticsProcessor {
  private readonly logger = new Logger(AnalyticsProcessor.name);

  constructor(private readonly analyticsService: AnalyticsService) {}

  @Process(JOB_NAMES.ANALYTICS_SNAPSHOT_AGENCY)
  async handleAgencySnapshot(job: Job<{ agencyId: string }>) {
    this.logger.log(`Taking analytics snapshot for agency ${job.data.agencyId}`);
    await this.analyticsService.snapshotAgency(job.data.agencyId);
  }

  @Process(JOB_NAMES.ANALYTICS_SNAPSHOT_PLATFORM)
  async handlePlatformSnapshot(_job: Job) {
    this.logger.log('Taking platform analytics snapshot');
    await this.analyticsService.snapshotPlatform();
  }
}
