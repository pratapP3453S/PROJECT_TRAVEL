import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * RejectAgencyDto — body for `POST /admin/agencies/:id/reject`.
 * `reason` is optional but strongly recommended — it is forwarded verbatim
 * in the rejection email so the agency owner can correct and resubmit.
 */
export class RejectAgencyDto {
  @ApiPropertyOptional({ example: 'PAN number unreadable; please re-upload a clearer scan.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
