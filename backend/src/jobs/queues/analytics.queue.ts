import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';

@Injectable()
export class AnalyticsQueue {
  constructor(@InjectQueue(QUEUE_NAMES.ANALYTICS) private readonly queue: Queue) {}

  async addAgencySnapshot(agencyId: string) {
    return this.queue.add(JOB_NAMES.ANALYTICS_SNAPSHOT_AGENCY, { agencyId });
  }

  async addPlatformSnapshot() {
    return this.queue.add(JOB_NAMES.ANALYTICS_SNAPSHOT_PLATFORM, {});
  }
}
