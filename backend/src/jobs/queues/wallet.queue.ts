import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';

/**
 * WalletQueue — typed producer for the wallet queue.
 *
 * Jobs:
 *   • WALLET_CREDIT_BOOKING_PAYOUT — credits agency + platform wallets when
 *     a booking transitions to COMPLETED. Payload carries everything the
 *     processor needs so the wallet service can be called idempotently.
 */
@Injectable()
export class WalletQueue {
  constructor(@InjectQueue(QUEUE_NAMES.WALLET) private readonly queue: Queue) {}

  enqueueBookingPayout(payload: {
    bookingId: string;
    agencyId: string;
    grossAmount: number;
    platformFee: number;
    currency: string;
  }): Promise<unknown> {
    return this.queue.add(JOB_NAMES.WALLET_CREDIT_BOOKING_PAYOUT, payload, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 5000 },
    });
  }
}
