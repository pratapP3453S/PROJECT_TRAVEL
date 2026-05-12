import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaymentProvider, Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { MockWebhookDto, VerifyPaymentDto } from './dto/test-webhook.dto';
import { PaymentRepository } from './payment.repository';
import { PaymentService } from './payment.service';

/**
 * PaymentController — HTTP surface for the payment module.
 *
 * Most callers use the wrapper endpoints in subscription / wallet / booking
 * (which create the intent and return the gateway payload). The endpoints
 * here are:
 *  • verify        — FE calls after a hosted-checkout / Razorpay completion
 *  • webhook       — provider → server (ALWAYS the source of truth)
 *  • get by id     — owner reads payment status (polling fallback)
 *  • test/webhook  — dev-only mock-provider helper (gated to ADMIN)
 */
@ApiTags('Payments')
@Controller('payments')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly repo: PaymentRepository,
  ) {}

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get a payment’s current status (owner-only)' })
  async getById(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const payment = await this.repo.findById(id);
    if (!payment) throw ApiError.fromDefinition(Errors.PAYMENT_NOT_FOUND);
    if (payment.ownerUserId !== user.id) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    return AppResponse.fromDefinition(Responses.OK, payment);
  }

  @Post(':id/verify')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify a payment after the gateway redirects back' })
  async verify(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VerifyPaymentDto,
  ) {
    const payment = await this.repo.findById(id);
    if (!payment) throw ApiError.fromDefinition(Errors.PAYMENT_NOT_FOUND);
    if (payment.ownerUserId !== user.id) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    const updated = await this.paymentService.verify(id, dto.payload ?? {});
    return AppResponse.fromDefinition(Responses.PAYMENT_VERIFIED, updated);
  }

  /**
   * Provider webhook receiver.
   *
   * Public route — authentication is the SIGNATURE on the inbound payload,
   * which each provider verifies in `handleWebhook`. We need the raw body
   * (Buffer) to compute the HMAC, so the route relies on the rawBody capture
   * configured in `main.ts`.
   */
  @Public()
  @Post('webhook/:provider')
  @HttpCode(200)
  @ApiOperation({ summary: 'Provider webhook receiver (signature-authenticated)' })
  async webhook(
    @Param('provider') providerCode: string,
    @Req() req: Request,
    @Headers('stripe-signature') stripeSig: string | undefined,
    @Headers('x-razorpay-signature') razorpaySig: string | undefined,
  ) {
    const provider = providerCode.toUpperCase() as PaymentProvider;
    const signature = stripeSig ?? razorpaySig;
    const rawBody =
      (req as unknown as { rawBody?: Buffer }).rawBody ?? Buffer.from(JSON.stringify(req.body));
    const result = await this.paymentService.handleWebhook(
      provider,
      rawBody,
      req.headers as Record<string, unknown>,
      signature,
    );
    return AppResponse.fromDefinition(Responses.PAYMENT_WEBHOOK_OK, result);
  }

  /**
   * Mock-only test endpoint — flips a Mock payment to SUCCEEDED / FAILED so
   * the FE can drive both branches without touching a real gateway. Gated to
   * ADMIN so it never accidentally exposes a way to mark anyone's payment as
   * paid in a non-mock environment.
   */
  @Post('test/webhook')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(200)
  @ApiOperation({ summary: '[Mock-only] Simulate a provider webhook for testing' })
  async testWebhook(@Body() dto: MockWebhookDto) {
    const result = await this.paymentService.handleWebhook(
      PaymentProvider.MOCK,
      Buffer.from(JSON.stringify(dto)),
      {},
      undefined,
    );
    return AppResponse.fromDefinition(Responses.PAYMENT_WEBHOOK_OK, result);
  }
}
