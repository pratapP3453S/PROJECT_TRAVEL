import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OtpPurpose, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { APP_CONSTANTS } from '../../common/constants/app.constants';
import { Errors } from '../../common/constants/error.constants';
import { ApiError } from '../../common/errors/api.error';
import { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import { NotificationService } from '../notification/notification.service';
import { OtpService } from '../otp/otp.service';
import { AuthRepository } from './auth.repository';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import {
  AuthResponse,
  AuthTokens,
  LoginResult,
  TwoFactorChallenge,
  toPublicUser,
} from './interfaces/auth.interface';

/**
 * Configuration constants — intentionally module-scoped so they can be tuned
 * in one place. They are not env-driven because changing them mid-flight
 * weakens the security posture without an audit trail.
 */
const LOCKOUT = {
  THRESHOLD: 5, // failed attempts before lockout
  LOCK_MINUTES: 15,
} as const;

/**
 * AuthService — owns credential verification, token signing, session
 * lifecycle, email verification, password reset, and 2FA orchestration.
 *
 * Collaborators:
 *  - AuthRepository      : auth-specific user data access
 *  - JwtService          : signs access + refresh tokens
 *  - ConfigService       : reads jwt.* settings
 *  - OtpService          : issues / verifies one-time codes (email verify,
 *                          password reset, 2FA login)
 *  - NotificationService : ships OTPs out via the active channel (console
 *                          adapter by default — production swaps to SES/SMTP)
 *
 * Token strategy:
 *  - Access token  : short-lived JWT (default 7d), { sub, email, role }
 *  - Refresh token : long-lived JWT (default 30d), { sub } only;
 *                    persisted as a bcrypt hash in `users.refresh_token`.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly otpService: OtpService,
    private readonly notifications: NotificationService,
  ) {}

  // ─── Registration ───────────────────────────────────────────────────────

  /**
   * Registers a new user, issues an initial token pair, AND fires off the
   * email-verification OTP. The user is usable (token works) before
   * verification — the verification flag gates other features (e.g. publishing
   * an agency, booking) at their respective service layers.
   */
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.authRepository.findByEmail(dto.email.toLowerCase());
    if (existing) throw ApiError.emailAlreadyExists();

    const hashedPassword = await bcrypt.hash(dto.password, APP_CONSTANTS.BCRYPT_ROUNDS);

    const user = await this.authRepository.create({
      email: dto.email.toLowerCase(),
      password: hashedPassword,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      role: (dto.role ?? 'TRAVELER') as never,
    });

    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.saveRefreshToken(user.id, tokens.refreshToken);
    await this.authRepository.updateLastLogin(user.id);

    // Fire-and-await email-verification OTP. We deliberately await so a channel
    // failure surfaces as a 5xx (the user is on the registration screen and
    // expects verification to "just work"). For password reset we will swallow
    // failures intentionally to avoid email-existence probes.
    await this.dispatchVerificationOtp(user);

    this.logger.log(`New user registered: ${user.email} (role=${user.role})`);
    return { user: toPublicUser(user), tokens };
  }

  // ─── Sign-in ───────────────────────────────────────────────────────────

  /**
   * Verifies credentials and either:
   *   • returns AuthResponse when 2FA is disabled, OR
   *   • issues a 2FA OTP and returns a TwoFactorChallenge sentinel.
   *
   * Failed-attempt accounting:
   *   Each wrong password increments `failedLoginAttempts`; the account is
   *   locked for LOCK_MINUTES once it crosses LOCKOUT.THRESHOLD. The lock
   *   precedence is checked BEFORE the password compare so a locked account
   *   never reveals whether a future password change worked.
   */
  async login(dto: LoginDto): Promise<LoginResult> {
    const user = await this.authRepository.findByEmail(dto.email.toLowerCase());
    if (!user) throw ApiError.invalidCredentials();

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw ApiError.fromDefinition(Errors.ACCOUNT_LOCKED);
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatches) {
      await this.authRepository.registerFailedLogin(
        user.id,
        LOCKOUT.THRESHOLD,
        LOCKOUT.LOCK_MINUTES,
      );
      throw ApiError.invalidCredentials();
    }

    if (user.status === 'SUSPENDED') {
      throw ApiError.fromDefinition(Errors.ACCOUNT_SUSPENDED);
    }
    if (user.status === 'INACTIVE') {
      throw ApiError.fromDefinition(Errors.ACCOUNT_INACTIVE);
    }

    // Credentials accepted — clear any prior failed-attempt residue.
    await this.authRepository.clearFailedLogins(user.id);

    if (user.twoFactorEnabled) {
      const otp = await this.otpService.issue(OtpPurpose.LOGIN_2FA, user.email);
      await this.notifications.sendLogin2faOtp({
        to: user.email,
        firstName: user.firstName,
        otp: otp.code,
        ttlMinutes: otp.ttlMinutes,
      });
      const challenge: TwoFactorChallenge = {
        twoFactorRequired: true,
        email: user.email,
        ttlMinutes: otp.ttlMinutes,
      };
      this.logger.log(`2FA challenge issued for ${user.email}`);
      return challenge;
    }

    return this.completeSignIn(user);
  }

  /**
   * Completes a 2FA-gated sign-in. Caller must have already received a
   * `TwoFactorChallenge` from `login`. The OTP store throttles re-tries.
   */
  async verifyTwoFactorLogin(email: string, code: string): Promise<AuthResponse> {
    const user = await this.authRepository.findByEmail(email.toLowerCase());
    if (!user) throw ApiError.invalidCredentials();
    if (!user.twoFactorEnabled) {
      throw ApiError.fromDefinition(Errors.TWO_FACTOR_NOT_ENABLED);
    }
    await this.otpService.verify(OtpPurpose.LOGIN_2FA, user.email, code);
    return this.completeSignIn(user);
  }

  // ─── Token rotation & logout (unchanged behaviour, kept for completeness) ─

  async refreshTokens(userId: string, rawRefreshToken: string): Promise<AuthTokens> {
    const user = await this.authRepository.findById(userId);
    if (!user || !user.refreshToken) {
      throw ApiError.fromDefinition(Errors.REFRESH_TOKEN_INVALID);
    }
    const tokenMatches = await bcrypt.compare(rawRefreshToken, user.refreshToken);
    if (!tokenMatches) {
      throw ApiError.fromDefinition(Errors.REFRESH_TOKEN_INVALID);
    }
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.saveRefreshToken(user.id, tokens.refreshToken);
    return tokens;
  }

  async logout(userId: string): Promise<void> {
    await this.authRepository.updateRefreshToken(userId, null);
  }

  // ─── Email verification ────────────────────────────────────────────────

  /**
   * Re-issues the email-verification OTP. Idempotent: if the email is already
   * verified, throws EMAIL_ALREADY_VERIFIED so the UI shows the right state.
   * Throttling is enforced inside OtpService.
   */
  async resendVerification(email: string): Promise<{ ttlMinutes: number }> {
    const user = await this.requireUserByEmail(email);
    if (user.emailVerified) {
      throw ApiError.fromDefinition(Errors.EMAIL_ALREADY_VERIFIED);
    }
    return this.dispatchVerificationOtp(user);
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<void> {
    const user = await this.requireUserByEmail(dto.email);
    if (user.emailVerified) {
      // Returning the same error keeps the surface uniform whether the user
      // double-submitted or arrived stale from an old tab.
      throw ApiError.fromDefinition(Errors.EMAIL_ALREADY_VERIFIED);
    }
    await this.otpService.verify(OtpPurpose.EMAIL_VERIFICATION, user.email, dto.code);
    await this.authRepository.verifyEmail(user.id);
    this.logger.log(`Email verified: ${user.email}`);
  }

  // ─── Password reset ────────────────────────────────────────────────────

  /**
   * Issues a password-reset OTP. We deliberately swallow "user not found" and
   * channel-delivery errors so the response shape never confirms or denies
   * email existence. The controller always returns 200.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.authRepository.findByEmail(dto.email.toLowerCase());
    if (!user) {
      this.logger.log(`Password-reset requested for unknown email=${dto.email}`);
      return;
    }
    try {
      const otp = await this.otpService.issue(OtpPurpose.PASSWORD_RESET, user.email);
      await this.notifications.sendPasswordResetOtp({
        to: user.email,
        firstName: user.firstName,
        otp: otp.code,
        ttlMinutes: otp.ttlMinutes,
      });
    } catch (err) {
      this.logger.warn(`Password-reset OTP delivery failed for ${user.email}`, err as Error);
      // Intentional: do not surface to caller (probe-resistance).
    }
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const user = await this.requireUserByEmail(dto.email);
    await this.otpService.verify(OtpPurpose.PASSWORD_RESET, user.email, dto.code);
    const hashedPassword = await bcrypt.hash(dto.newPassword, APP_CONSTANTS.BCRYPT_ROUNDS);
    await this.authRepository.updatePassword(user.id, hashedPassword);
    this.logger.log(`Password reset for ${user.email}`);
  }

  // ─── 2FA toggle ────────────────────────────────────────────────────────

  /**
   * Enables 2FA for the calling user. We do NOT require an OTP confirmation
   * to enable — the very next login will challenge them, which is its own
   * end-to-end test that the email channel works for them.
   */
  async enableTwoFactor(userId: string): Promise<void> {
    const user = await this.requireUserById(userId);
    if (user.twoFactorEnabled) {
      throw ApiError.fromDefinition(Errors.TWO_FACTOR_ALREADY_ENABLED);
    }
    await this.authRepository.setTwoFactor(user.id, true);
    this.logger.log(`2FA enabled for ${user.email}`);
  }

  /**
   * Disables 2FA. Requires the current password as a confirmation step —
   * mitigates a stolen access-token from silently downgrading the account.
   */
  async disableTwoFactor(userId: string, password: string): Promise<void> {
    const user = await this.requireUserById(userId);
    if (!user.twoFactorEnabled) {
      throw ApiError.fromDefinition(Errors.TWO_FACTOR_NOT_ENABLED);
    }
    if (!(await bcrypt.compare(password, user.password))) {
      throw ApiError.invalidCredentials();
    }
    await this.authRepository.setTwoFactor(user.id, false);
    await this.otpService.clear(OtpPurpose.LOGIN_2FA, user.email);
    this.logger.log(`2FA disabled for ${user.email}`);
  }

  // ─── Internals ─────────────────────────────────────────────────────────

  /** Issues tokens, rotates the refresh hash, stamps last-login. */
  private async completeSignIn(user: User): Promise<AuthResponse> {
    const tokens = await this.generateTokens(user.id, user.email, user.role);
    await this.saveRefreshToken(user.id, tokens.refreshToken);
    await this.authRepository.updateLastLogin(user.id);
    this.logger.log(`User logged in: ${user.email}`);
    return { user: toPublicUser(user), tokens };
  }

  private async generateTokens(userId: string, email: string, role: string): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, email, role: role as never };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('jwt.secret'),
        expiresIn: this.configService.get<string>('jwt.expiresIn', '7d'),
      }),
      this.jwtService.signAsync(
        { sub: userId, jti: randomUUID() },
        {
          secret: this.configService.get<string>('jwt.refreshSecret'),
          expiresIn: this.configService.get<string>('jwt.refreshExpiresIn', '30d'),
        },
      ),
    ]);
    return { accessToken, refreshToken, expiresIn: 7 * 24 * 60 * 60 };
  }

  private async saveRefreshToken(userId: string, rawToken: string): Promise<void> {
    const hashed = await bcrypt.hash(rawToken, APP_CONSTANTS.BCRYPT_ROUNDS);
    await this.authRepository.updateRefreshToken(userId, hashed);
  }

  private async dispatchVerificationOtp(user: User): Promise<{ ttlMinutes: number }> {
    const otp = await this.otpService.issue(OtpPurpose.EMAIL_VERIFICATION, user.email);
    await this.notifications.sendEmailVerificationOtp({
      to: user.email,
      firstName: user.firstName,
      otp: otp.code,
      ttlMinutes: otp.ttlMinutes,
    });
    return { ttlMinutes: otp.ttlMinutes };
  }

  private async requireUserByEmail(email: string): Promise<User> {
    const user = await this.authRepository.findByEmail(email.toLowerCase());
    if (!user) throw ApiError.userNotFound();
    return user;
  }

  private async requireUserById(userId: string): Promise<User> {
    const user = await this.authRepository.findById(userId);
    if (!user) throw ApiError.userNotFound();
    return user;
  }
}
