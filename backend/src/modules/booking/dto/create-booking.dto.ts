import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateBookingDto {
  @ApiProperty() @IsUUID() packageId: string;

  @ApiProperty({ example: '2026-08-15' }) @IsDateString() travelDate: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  groupSize: number;

  @ApiPropertyOptional({
    description: 'Free-form customizations (hotel tier, opt-outs, add-ons, etc.)',
    example: { hotelTier: 'budget', removeWaterSports: true, extraDays: 1 },
  })
  @IsOptional()
  customizations?: unknown;

  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
}
