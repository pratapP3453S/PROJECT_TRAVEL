import { Role, User } from '@prisma/client';

/**
 * auth.interface — data shapes returned by AuthService to AuthController.
 *
 * AuthTokens:
 *  accessToken  : short-lived JWT (default 7d) signed with jwt.secret.
 *  refreshToken : long-lived JWT (default 30d) signed with jwt.refreshSecret.
 *  expiresIn    : access token TTL in seconds (7 * 24 * 60 * 60 = 604800).
 *
 * AuthResponse:
 *  Returned by register() and login(). Combines the public user profile
 *  (no password, no refreshToken hash) with the new token pair.
 *
 * PublicUser:
 *  Safe subset of the Prisma User model — no sensitive fields.
 *  Used in API responses so the password hash and refresh token never
 *  leave the server.
 *
 * toPublicUser(user):
 *  Maps a full Prisma User to PublicUser. Called by AuthService after
 *  register() and login() before returning to the controller.
 */

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: PublicUser;
  tokens: AuthTokens;
}

/**
 * TwoFactorChallenge — returned by `login` when the account has 2FA enabled.
 * The client must follow up with `POST /auth/2fa/verify` (email + code) to
 * receive the actual AuthTokens.
 */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  email: string;
  /** TTL in minutes — surface in the UI ("code expires in 10 minutes"). */
  ttlMinutes: number;
}

/** Login result is either an AuthResponse (no 2FA) or a TwoFactorChallenge. */
export type LoginResult = AuthResponse | TwoFactorChallenge;

export interface PublicUser {
  id: string;
  email: string;
  username: string | null;
  firstName: string;
  lastName: string;
  role: Role;
  avatar: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: Date;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username ?? null,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    avatar: user.avatar,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    createdAt: user.createdAt,
  };
}
