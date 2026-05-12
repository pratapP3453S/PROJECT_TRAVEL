import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';

/**
 * VerifyTwoFactorLoginDto — body for `POST /auth/2fa/verify`.
 *
 * After credentials succeed for a user with `twoFactorEnabled = true`, login
 * returns `TWO_FACTOR_REQUIRED` instead of tokens; the client then submits
 * (email, code) here to complete sign-in.
 */
export class VerifyTwoFactorLoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  email: string;

  @ApiProperty({ example: '482917', minLength: 4, maxLength: 8 })
  @IsString()
  @Length(4, 8)
  code: string;
}

/** Body for `POST /auth/2fa/disable` — confirms with current password. */
export class DisableTwoFactorDto {
  @ApiProperty({ example: 'CurrentPassword@123' })
  @IsString()
  password: string;
}
