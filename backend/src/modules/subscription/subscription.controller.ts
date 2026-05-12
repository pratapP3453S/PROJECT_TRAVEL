import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { StartCheckoutDto } from './dto/start-checkout.dto';
import { SubscriptionService } from './subscription.service';

/**
 * SubscriptionController — agency-facing subscription HTTP surface.
 *
 * Routes:
 *   GET    /subscriptions/plans                    PUBLIC (pricing page)
 *   GET    /subscriptions/me                       AGENCY  (current plan card)
 *   POST   /subscriptions/checkout                 AGENCY  (start payment)
 *   DELETE /subscriptions/:id                      AGENCY  (cancel auto-renew)
 */
@ApiTags('Subscriptions')
@Controller('subscriptions')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionController {
  constructor(private readonly subscriptionService: SubscriptionService) {}

  @Public()
  @Get('plans')
  @ApiOperation({ summary: 'List public subscription plans' })
  async listPlans() {
    const plans = await this.subscriptionService.listPublicPlans();
    return AppResponse.fromDefinition(Responses.PLANS_FETCHED, plans);
  }

  @Get('me')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Current subscription for my agency' })
  async getMine(@CurrentUser() user: AuthenticatedUser) {
    const sub = await this.subscriptionService.currentForAgencyOwner(user.id);
    return AppResponse.fromDefinition(Responses.SUBSCRIPTION_FETCHED, sub);
  }

  @Post('checkout')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Start a checkout for the chosen plan' })
  async startCheckout(@CurrentUser() user: AuthenticatedUser, @Body() dto: StartCheckoutDto) {
    const result = await this.subscriptionService.startCheckout(user.id, dto.planId, user.email);
    return AppResponse.fromDefinition(Responses.SUBSCRIPTION_CHECKOUT_CREATED, result);
  }

  @Delete(':id')
  @Roles(Role.AGENCY)
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a subscription (turns off auto-renew)' })
  async cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const sub = await this.subscriptionService.cancel(id, user.id);
    return AppResponse.fromDefinition(Responses.SUBSCRIPTION_CANCELLED, sub);
  }
}
