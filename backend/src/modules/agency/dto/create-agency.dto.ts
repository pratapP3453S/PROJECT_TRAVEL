import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * CreateAgencyDto — request body for `POST /agencies`.
 *
 * The owner is resolved from the JWT and never trusted from the body.
 * `slug` is optional — when omitted, ISlugGenerator derives one from `name`.
 *
 * Validated by AppValidationPipe (class-validator) before reaching the
 * controller. All strings are XSS-stripped by SanitizeMiddleware first.
 */
export class CreateAgencyDto {
  @ApiProperty({ example: 'Himalayan Trails Co.', description: 'Public display name.' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({
    example: 'himalayan-trails-co',
    description: 'URL slug. Optional — auto-derived from name when omitted.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug must contain only lower-case letters, digits, and hyphens.',
  })
  @MinLength(3)
  @MaxLength(80)
  slug?: string;

  @ApiPropertyOptional({ description: 'Long-form profile description (markdown allowed).' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Permanent URL of the agency logo.' })
  @IsOptional()
  @IsString()
  logo?: string;

  @ApiPropertyOptional({ description: 'Permanent URL of the cover image (16:9).' })
  @IsOptional()
  @IsString()
  coverImage?: string;

  @ApiPropertyOptional({ description: 'Marketing website URL.' })
  @IsOptional()
  @IsUrl({}, { message: 'Website must be a valid URL.' })
  website?: string;

  @ApiProperty({ example: 'contact@himalayantrails.in' })
  @IsEmail({}, { message: 'Contact email must be a valid email address.' })
  contactEmail: string;

  @ApiProperty({ example: '+919999999999' })
  @IsString()
  @IsNotEmpty()
  contactPhone: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(280) address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) state?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) country?: string;
}
