import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role, WalletOwnerType } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { AgencyService } from '../agency/agency.service';
import { toPublicWallet, toPublicWalletTransaction } from './interfaces/wallet.interface';
import { WalletService } from './wallet.service';

/**
 * WalletController — read-only HTTP surface.
 *
 * Mutations are NEVER exposed here — they happen via WalletService called
 * from the relevant domain (PaymentService → wallet credit on top-up,
 * BookingService → agency payout on completion, SubscriptionService → debit
 * on monthly charge).
 *
 * Routes:
 *   GET /wallet/me                        my (traveler) wallet
 *   GET /wallet/me/transactions           my transactions, paginated
 *   GET /wallet/agency                    my agency's wallet (AGENCY only)
 *   GET /wallet/agency/transactions       agency transactions (AGENCY only)
 *   GET /wallet/platform                  the platform wallet (ADMIN only)
 *   GET /wallet/platform/transactions     platform fee history (ADMIN only)
 */
@ApiTags('Wallet')
@Controller('wallet')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth('JWT-auth')
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly agencyService: AgencyService,
  ) {}

  // ─── Traveler ──────────────────────────────────────────────────────────

  @Get('me')
  @ApiOperation({ summary: 'Get my (traveler) wallet' })
  async getMine(@CurrentUser() user: AuthenticatedUser) {
    const wallet = await this.walletService.ensureFor(WalletOwnerType.USER, user.id);
    return AppResponse.fromDefinition(Responses.WALLET_FETCHED, toPublicWallet(wallet));
  }

  @Get('me/transactions')
  @ApiOperation({ summary: 'My wallet transactions (newest first)' })
  async myTransactions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationDto,
  ) {
    const wallet = await this.walletService.ensureFor(WalletOwnerType.USER, user.id);
    const { items, meta } = await this.walletService.listTransactions(wallet.id, query);
    return AppResponse.fromDefinition(
      Responses.WALLET_TRANSACTIONS_FETCHED,
      items.map(toPublicWalletTransaction),
      meta,
    );
  }

  // ─── Agency ────────────────────────────────────────────────────────────

  @Get('agency')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'My agency’s wallet' })
  async getAgency(@CurrentUser() user: AuthenticatedUser) {
    const agency = await this.agencyService.findByOwner(user.id);
    const wallet = await this.walletService.ensureFor(WalletOwnerType.AGENCY, agency.id);
    return AppResponse.fromDefinition(Responses.WALLET_FETCHED, toPublicWallet(wallet));
  }

  @Get('agency/transactions')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'My agency’s wallet transactions' })
  async agencyTransactions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationDto,
  ) {
    const agency = await this.agencyService.findByOwner(user.id);
    const wallet = await this.walletService.ensureFor(WalletOwnerType.AGENCY, agency.id);
    const { items, meta } = await this.walletService.listTransactions(wallet.id, query);
    return AppResponse.fromDefinition(
      Responses.WALLET_TRANSACTIONS_FETCHED,
      items.map(toPublicWalletTransaction),
      meta,
    );
  }

  // ─── Platform (ADMIN) ──────────────────────────────────────────────────

  @Get('platform')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: '[Admin] Platform wallet (collected fees)' })
  async getPlatform() {
    const wallet = await this.walletService.platformWallet();
    return AppResponse.fromDefinition(Responses.WALLET_FETCHED, toPublicWallet(wallet));
  }

  @Get('platform/transactions')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: '[Admin] Platform wallet transactions (commissions / settlements)' })
  async platformTransactions(@Query() query: PaginationDto) {
    const wallet = await this.walletService.platformWallet();
    const { items, meta } = await this.walletService.listTransactions(wallet.id, query);
    return AppResponse.fromDefinition(
      Responses.WALLET_TRANSACTIONS_FETCHED,
      items.map(toPublicWalletTransaction),
      meta,
    );
  }
}
