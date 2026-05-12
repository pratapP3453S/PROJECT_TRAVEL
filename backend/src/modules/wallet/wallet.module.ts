import { Global, Module } from '@nestjs/common';
import { AgencyModule } from '../agency/agency.module';
import { WalletController } from './wallet.controller';
import { WalletRepository } from './wallet.repository';
import { WalletService } from './wallet.service';

/**
 * WalletModule — `@Global` so subscription / payment / booking can inject
 * WalletService directly. Imports AgencyModule because the controller
 * resolves the caller's agency for `/wallet/agency`.
 *
 * Mutations are NEVER exposed via the controller — they always flow from a
 * domain action (subscription charge, payment top-up, booking payout).
 */
@Global()
@Module({
  imports: [AgencyModule.forRoot()],
  controllers: [WalletController],
  providers: [WalletRepository, WalletService],
  exports: [WalletService, WalletRepository],
})
export class WalletModule {}
