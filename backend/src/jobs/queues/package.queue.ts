import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';

/**
 * PackageQueue — typed producer for the package queue.
 *
 * Jobs:
 *   • PACKAGE_EXPIRATION_SWEEP — kicks off the per-package expiration job.
 *     Runs hourly via the cron sweep AND on demand via the admin testing endpoint.
 */
@Injectable()
export class PackageQueue {
  constructor(@InjectQueue(QUEUE_NAMES.PACKAGE) private readonly queue: Queue) {}

  enqueueExpirationSweep(): Promise<unknown> {
    return this.queue.add(
      JOB_NAMES.PACKAGE_EXPIRATION_SWEEP,
      {},
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
  }
}
