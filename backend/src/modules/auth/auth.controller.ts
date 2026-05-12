import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { AuthService } from './auth.service';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/forgot-password.dto';
import { LoginDto, RefreshTokenDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  DisableTwoFactorDto,
  VerifyTwoFactorLoginDto,
} from './dto/two-factor.dto';
import { ResendVerificationDto, VerifyEmailDto } from './dto/verify-email.dto';

/**
 * AuthController — HTTP boundary for every authentication / onboarding flow.
 *
 * Route map:
 *   POST /auth/register              register()                  Public
 *   POST /auth/login                 login()                     Public
 *   POST /auth/refresh               refreshTokens()             Public
 *   POST /auth/logout                logout()                    Auth
 *   POST /auth/verify-email          verifyEmail()               Public
 *   POST /auth/verify-email/resend   resendVerification()        Public
 *   POST /auth/forgot-password       forgotPassword()            Public  (always 200)
 *   POST /auth/reset-password        resetPassword()             Public
 *   POST /auth/2fa/verify            verifyTwoFactorLogin()      Public  (sealed by login challenge)
 *   POST /auth/2fa/enable            enableTwoFactor()           Auth
 *   POST /auth/2fa/disable           disableTwoFactor()          Auth   (re-confirms password)
 *
 * `login` returns either the standard auth payload OR a `TwoFactorChallenge`
 * sentinel — callers must inspect `data.twoFactorRequired` to branch.
 */
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ─── Registration / sign-in ─────────────────────────────────────────────

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiResponse({ status: 201, description: 'User registered' })
  @ApiResponse({ status: 409, description: 'Email already exists' })
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    return AppResponse.fromDefinition(Responses.REGISTER_SUCCESS, result);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Login with email and password (may return 2FA challenge)' })
  async login(@Body() dto: LoginDto) {
    const result = await this.authService.login(dto);
    return AppResponse.fromDefinition(Responses.LOGIN_SUCCESS, result);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Refresh access token via rotation' })
  async refreshTokens(@Body() dto: RefreshTokenDto) {
    const payload = this.decodeRefreshToken(dto.refreshToken);
    const tokens = await this.authService.refreshTokens(payload.sub, dto.refreshToken);
    return AppResponse.fromDefinition(Responses.TOKEN_REFRESHED, tokens);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(200)
  @ApiOperation({ summary: 'Logout current user (clears refresh token)' })
  async logout(@CurrentUser() user: AuthenticatedUser) {
    await this.authService.logout(user.id);
    return AppResponse.fromDefinition(Responses.LOGOUT_SUCCESS);
  }

  // ─── Email verification ────────────────────────────────────────────────

  @Public()
  @Post('verify-email')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify the email-verification OTP' })
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.authService.verifyEmail(dto);
    return AppResponse.fromDefinition(Responses.EMAIL_VERIFIED);
  }

  @Public()
  @Post('verify-email/resend')
  @HttpCode(200)
  @ApiOperation({ summary: 'Re-issue the email-verification OTP' })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    const result = await this.authService.resendVerification(dto.email);
    return AppResponse.fromDefinition(Responses.VERIFICATION_EMAIL_SENT, result);
  }

  // ─── Password reset ────────────────────────────────────────────────────

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Request a password-reset OTP (always 200 — probe-resistant)' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto);
    return AppResponse.fromDefinition(Responses.PASSWORD_RESET_EMAIL_SENT);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Submit OTP + new password to complete reset' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto);
    return AppResponse.fromDefinition(Responses.PASSWORD_RESET_SUCCESS);
  }

  // ─── Two-factor authentication ─────────────────────────────────────────

  @Public()
  @Post('2fa/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'Complete sign-in by submitting the 2FA OTP' })
  async verifyTwoFactorLogin(@Body() dto: VerifyTwoFactorLoginDto) {
    const result = await this.authService.verifyTwoFactorLogin(dto.email, dto.code);
    return AppResponse.fromDefinition(Responses.LOGIN_SUCCESS, result);
  }

  @Post('2fa/enable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(200)
  @ApiOperation({ summary: 'Enable email-OTP two-factor authentication' })
  async enableTwoFactor(@CurrentUser() user: AuthenticatedUser) {
    await this.authService.enableTwoFactor(user.id);
    return AppResponse.fromDefinition(Responses.TWO_FACTOR_ENABLED);
  }

  @Post('2fa/disable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(200)
  @ApiOperation({ summary: 'Disable 2FA (requires password confirmation)' })
  async disableTwoFactor(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DisableTwoFactorDto,
  ) {
    await this.authService.disableTwoFactor(user.id, dto.password);
    return AppResponse.fromDefinition(Responses.TWO_FACTOR_DISABLED);
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  private decodeRefreshToken(token: string): { sub: string } {
    try {
      const base64Payload = token.split('.')[1];
      const payload = JSON.parse(Buffer.from(base64Payload, 'base64').toString('utf8')) as {
        sub: string;
      };
      return payload;
    } catch {
      throw new Error('Invalid refresh token format');
    }
  }
}
