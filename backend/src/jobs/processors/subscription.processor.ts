import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';
import { SubscriptionService } from '../../modules/subscription/subscription.service';
import { SubscriptionRepository } from '../../modules/subscription/subscription.repository';

/**
 * SubscriptionProcessor — consumes the subscription-queue.
 *
 * Currently handles:
 *   • SUBSCRIPTION_DEDUCTION — debit one billing cycle from the agency
 *     wallet via SubscriptionService.chargeMonthlyDeduction. Idempotent
 *     against retries (the wallet ledger refuses double-debits).
 *
 * Failures bubble up so BullMQ honours the queue's exponential backoff
 * (`attempts: 3, backoff: 5s exponential`).
 */
@Processor(QUEUE_NAMES.SUBSCRIPTION)
export class SubscriptionProcessor {
  private readonly logger = new Logger('Worker:Subscription');

  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly subscriptionRepository: SubscriptionRepository,
  ) {}

  @Process(JOB_NAMES.SUBSCRIPTION_DEDUCTION)
  async handleDeduction(job: Job<{ subscriptionId: string }>): Promise<void> {
    const { subscriptionId } = job.data;
    const subscription = await this.subscriptionRepository.findById(subscriptionId);
    if (!subscription) {
      this.logger.warn(`Subscription not found in deduction job: ${subscriptionId}`);
      return;
    }
    const result = await this.subscriptionService.chargeMonthlyDeduction(subscription);
    this.logger.log(
      `Deduction processed sub=${subscriptionId} status=${result.status} tx=${result.transactionId ?? '-'}`,
    );
  }
}
