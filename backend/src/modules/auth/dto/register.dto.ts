import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Role } from '@prisma/client';

/**
 * RegistrationRole — the subset of Role values a user may self-assign at signup.
 * SUPER_ADMIN, ADMIN, and the legacy USER value are intentionally excluded;
 * those roles are provisioned by other flows (admin invite, seed script).
 */
export type RegistrationRole = Extract<Role, 'TRAVELER' | 'AGENCY'>;

/**
 * RegisterDto — request body for POST /auth/register.
 *
 * Validated by AppValidationPipe (class-validator) before reaching the controller.
 * All strings are trimmed and XSS-sanitized by SanitizeMiddleware before validation.
 *
 * Constraints:
 *  email     : valid email format (normalized to lower-case in AuthService).
 *  password  : 8–128 chars; must contain uppercase, lowercase, digit, special char.
 *              Matches regex: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).../.
 *  firstName : 2–50 chars, required.
 *  lastName  : 2–50 chars, required.
 *  phone     : optional; E.164 format recommended but not enforced here.
 *
 * Used by: AuthController.register() → AuthService.register()
 */
export class RegisterDto {
  @ApiProperty({ example: 'john.doe@example.com', description: 'User email address' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    example: 'Password@123',
    description: 'Password (min 8 chars, must include uppercase, lowercase, number, special char)',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters long.' })
  @MaxLength(128, { message: 'Password must not exceed 128 characters.' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character.',
  })
  password: string;

  @ApiProperty({ example: 'John', description: 'First name' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: 'First name must be at least 2 characters long.' })
  @MaxLength(50, { message: 'First name must not exceed 50 characters.' })
  firstName: string;

  @ApiProperty({ example: 'Doe', description: 'Last name' })
  @IsString()
  @IsNotEmpty()
  @MinLength(2, { message: 'Last name must be at least 2 characters long.' })
  @MaxLength(50, { message: 'Last name must not exceed 50 characters.' })
  lastName: string;

  @ApiPropertyOptional({ example: '+1234567890', description: 'Phone number' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    example: 'TRAVELER',
    enum: ['TRAVELER', 'AGENCY'],
    description: 'Account type to register as. Defaults to TRAVELER.',
  })
  @IsOptional()
  @IsIn(['TRAVELER', 'AGENCY'], { message: 'Role must be TRAVELER or AGENCY.' })
  role?: RegistrationRole;
}
