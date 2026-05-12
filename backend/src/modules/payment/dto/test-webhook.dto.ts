import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

/**
 * MockWebhookDto — body for `POST /payments/test/webhook` (development only).
 *
 * Lets the FE drive happy / sad paths against the MockPaymentProvider without
 * touching real gateways. Production guards: the route is gated to ADMIN
 * AND only registered when `PAYMENT_PROVIDER_MODE=mock`.
 */
export class MockWebhookDto {
  @ApiProperty({ description: 'Internal Payment.id to flip.' })
  @IsString()
  paymentId: string;

  @ApiPropertyOptional({ enum: ['success', 'fail'], default: 'success' })
  @IsOptional()
  @IsIn(['success', 'fail'])
  simulate?: 'success' | 'fail';

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  method?: PaymentMethod;
}

/** Body for `POST /payments/:id/verify`. */
export class VerifyPaymentDto {
  @ApiProperty({ description: 'Free-form payload — gateway-specific.' })
  payload: Record<string, unknown>;
}
