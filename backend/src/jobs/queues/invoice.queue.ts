import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';

@Injectable()
export class InvoiceQueue {
  constructor(@InjectQueue(QUEUE_NAMES.INVOICE) private readonly queue: Queue) {}

  async addGenerateJob(bookingId: string, requesterId: string) {
    return this.queue.add(JOB_NAMES.GENERATE_INVOICE, { bookingId, requesterId });
  }
}
