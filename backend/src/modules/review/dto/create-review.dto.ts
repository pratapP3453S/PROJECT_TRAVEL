import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ReviewTarget } from '@prisma/client';

export class CreateReviewDto {
  @ApiProperty({ enum: ReviewTarget }) @IsEnum(ReviewTarget) targetType: ReviewTarget;

  @ApiProperty() @IsUUID() targetId: string;

  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) title?: string;

  @ApiProperty() @IsString() @MinLength(10) @MaxLength(2000) content: string;
}
