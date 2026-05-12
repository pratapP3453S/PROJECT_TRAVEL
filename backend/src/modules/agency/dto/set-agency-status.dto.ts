import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { AgencyStatus } from '@prisma/client';

/**
 * SetAgencyStatusDto — request body for `PATCH /agencies/:id/status`.
 * Whether the transition is permitted is decided by the active
 * IAgencyVerificationPolicy; this DTO only validates the enum shape.
 */
export class SetAgencyStatusDto {
  @ApiProperty({ enum: AgencyStatus })
  @IsEnum(AgencyStatus)
  status: AgencyStatus;
}
