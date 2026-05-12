import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { WalletOwnerType, WalletTransactionCategory } from '@prisma/client';
import { Job } from 'bull';
import { JOB_NAMES, QUEUE_NAMES } from '../../common/constants/app.constants';
import { PLATFORM_WALLET_OWNER_ID } from '../../modules/wallet/constants/wallet.constants';
import { WalletService } from '../../modules/wallet/wallet.service';

/**
 * WalletProcessor — consumes the wallet-queue.
 *
 * WALLET_CREDIT_BOOKING_PAYOUT runs the two-leg credit for a completed
 * booking:
 *   1. Agency wallet ← (grossAmount - platformFee)  [BOOKING_PAYOUT]
 *   2. Platform wallet ← platformFee                [PLATFORM_FEE]
 *
 * Both legs use the same idempotency key (BOOKING, bookingId) so a job retry
 * cannot double-credit either side.
 */
@Processor(QUEUE_NAMES.WALLET)
export class WalletProcessor {
  private readonly logger = new Logger('Worker:Wallet');

  constructor(private readonly walletService: WalletService) {}

  @Process(JOB_NAMES.WALLET_CREDIT_BOOKING_PAYOUT)
  async handleBookingPayout(
    job: Job<{
      bookingId: string;
      agencyId: string;
      grossAmount: number;
      platformFee: number;
      currency: string;
    }>,
  ): Promise<void> {
    const { bookingId, agencyId, grossAmount, platformFee } = job.data;
    const payout = grossAmount - platformFee;

    if (payout > 0) {
      await this.walletService.credit(WalletOwnerType.AGENCY, agencyId, {
        amount: payout,
        category: WalletTransactionCategory.BOOKING_PAYOUT,
        referenceType: 'BOOKING',
        referenceId: bookingId,
        description: `Booking payout (gross ${grossAmount} - fee ${platformFee})`,
      });
    }
    if (platformFee > 0) {
      await this.walletService.credit(WalletOwnerType.PLATFORM, PLATFORM_WALLET_OWNER_ID, {
        amount: platformFee,
        category: WalletTransactionCategory.PLATFORM_FEE,
        referenceType: 'BOOKING',
        referenceId: bookingId,
        description: `Platform fee from booking ${bookingId}`,
      });
    }
    this.logger.log(`Booking payout processed bookingId=${bookingId} payout=${payout} fee=${platformFee}`);
  }
}
