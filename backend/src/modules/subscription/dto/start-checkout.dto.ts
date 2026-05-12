import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * StartCheckoutDto — body for `POST /subscriptions/checkout`.
 * `customerEmail` is taken from the JWT-resolved user, so the body only
 * carries the chosen plan.
 */
export class StartCheckoutDto {
  @ApiProperty({ example: 'plan-uuid' })
  @IsUUID()
  planId: string;
}
