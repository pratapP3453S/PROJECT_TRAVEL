import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { ApiError } from '../common/errors/api.error';
import { Errors } from '../common/constants/error.constants';
import { QUEUE_NAMES } from '../common/constants/app.constants';

/**
 * QueueMonitorService — read-only views over every Bull queue + a single
 * "retry by id" mutation.
 *
 * Used by the admin queue page (`/admin/queues`) and the admin testing
 * endpoints. Does not assume any specific queue's job shape — everything is
 * keyed by queue name.
 */
@Injectable()
export class QueueMonitorService {
  private readonly queues: Map<string, Queue>;

  constructor(
    @InjectQueue(QUEUE_NAMES.EMAIL) emailQ: Queue,
    @InjectQueue(QUEUE_NAMES.UPLOAD) uploadQ: Queue,
    @InjectQueue(QUEUE_NAMES.NOTIFICATION) notificationQ: Queue,
    @InjectQueue(QUEUE_NAMES.SUBSCRIPTION) subscriptionQ: Queue,
    @InjectQueue(QUEUE_NAMES.WALLET) walletQ: Queue,
    @InjectQueue(QUEUE_NAMES.PACKAGE) packageQ: Queue,
    @InjectQueue(QUEUE_NAMES.PAYMENT) paymentQ: Queue,
  ) {
    this.queues = new Map([
      [QUEUE_NAMES.EMAIL, emailQ],
      [QUEUE_NAMES.UPLOAD, uploadQ],
      [QUEUE_NAMES.NOTIFICATION, notificationQ],
      [QUEUE_NAMES.SUBSCRIPTION, subscriptionQ],
      [QUEUE_NAMES.WALLET, walletQ],
      [QUEUE_NAMES.PACKAGE, packageQ],
      [QUEUE_NAMES.PAYMENT, paymentQ],
    ]);
  }

  /** Per-queue counts (waiting / active / completed / failed / delayed). */
  async statusAll(): Promise<
    Array<{
      name: string;
      counts: { waiting: number; active: number; completed: number; failed: number; delayed: number };
    }>
  > {
    return Promise.all(
      Array.from(this.queues.entries()).map(async ([name, q]) => ({
        name,
        counts: await q.getJobCounts(),
      })),
    );
  }

  /**
   * Failed jobs across all queues. Capped per queue so a runaway dead-letter
   * pile doesn't blow up the response.
   */
  async listFailed(perQueue = 25): Promise<
    Array<{ queue: string; jobId: string; name: string; failedReason?: string; attemptsMade: number; data: unknown }>
  > {
    const out: Awaited<ReturnType<QueueMonitorService['listFailed']>> = [];
    for (const [name, q] of this.queues) {
      const jobs = await q.getFailed(0, perQueue - 1);
      jobs.forEach((j) => {
        out.push({
          queue: name,
          jobId: String(j.id),
          name: j.name,
          failedReason: j.failedReason,
          attemptsMade: j.attemptsMade,
          data: j.data,
        });
      });
    }
    return out;
  }

  async retry(queueName: string, jobId: string): Promise<{ ok: true }> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw ApiError.fromDefinition(Errors.NOT_FOUND, {
        details: `Queue not found: ${queueName}`,
      });
    }
    const job = await queue.getJob(jobId);
    if (!job) {
      throw ApiError.fromDefinition(Errors.NOT_FOUND, {
        details: `Job not found: ${queueName}/${jobId}`,
      });
    }
    await job.retry();
    return { ok: true };
  }
}
