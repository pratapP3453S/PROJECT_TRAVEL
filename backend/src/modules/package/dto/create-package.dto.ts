import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PackageStatus } from '@prisma/client';

export class CreatePackageDto {
  @ApiProperty({ example: 'Mumbai Darshan – 3 Day City Tour' })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({
    example: 'mumbai-darshan-3d',
    description: 'URL slug. Optional — auto-derived from title when omitted.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must contain only lower-case letters, digits, and hyphens.',
  })
  @MinLength(3)
  @MaxLength(120)
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(280)
  summary?: string;

  @ApiProperty()
  @IsString()
  @MinLength(20)
  description: string;

  @ApiProperty({ example: 8499 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ example: 3 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  durationDays: number;

  @ApiProperty({ type: [String], example: ['Mumbai', 'Lonavala'] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  destinations: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @ApiPropertyOptional({
    description: 'Day-by-day itinerary as an array of { day, title, details }',
  })
  @IsOptional()
  itinerary?: unknown;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  inclusions?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  exclusions?: string[];

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  maxGroupSize?: number;

  @ApiPropertyOptional({ enum: PackageStatus, default: PackageStatus.DRAFT })
  @IsOptional()
  @IsEnum(PackageStatus)
  status?: PackageStatus;
}
