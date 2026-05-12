import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';

/**
 * SubscriptionQueue — typed producer for the subscription queue.
 *
 * The cron (`CronService.runMonthlyDeductionSweep`) and the admin
 * testing endpoint both call `enqueueDeduction` so the same processor handles
 * both scheduled and manual triggers.
 */
@Injectable()
export class SubscriptionQueue {
  constructor(
    @InjectQueue(QUEUE_NAMES.SUBSCRIPTION) private readonly queue: Queue,
  ) {}

  enqueueDeduction(subscriptionId: string): Promise<unknown> {
    return this.queue.add(
      JOB_NAMES.SUBSCRIPTION_DEDUCTION,
      { subscriptionId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
      },
    );
  }
}
