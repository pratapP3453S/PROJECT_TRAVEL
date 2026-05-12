import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';

/**
 * VerifyEmailDto — request body for `POST /auth/verify-email`.
 * `code` is delivered out-of-band by NotificationService → user pastes it back.
 */
export class VerifyEmailDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  email: string;

  @ApiProperty({ example: '482917', minLength: 4, maxLength: 8 })
  @IsString()
  @Length(4, 8)
  code: string;
}

/** Re-issuance — `POST /auth/verify-email/resend`. */
export class ResendVerificationDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  email: string;
}
