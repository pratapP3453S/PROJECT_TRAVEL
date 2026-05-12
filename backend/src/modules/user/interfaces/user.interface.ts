import { Role, UserStatus } from '@prisma/client';

/**
 * PublicUserProfile — safe user shape returned by UserService to the API layer.
 *
 * Sensitive fields excluded: password, refreshToken, passwordResetToken,
 * passwordResetExpiry, failedLoginAttempts, lockedUntil.
 *
 * twoFactorEnabled is included (not sensitive — users need to know if 2FA is on).
 * username / bio / location are social-profile fields — always public.
 *
 * Used by: UserService, UserController responses, and the Redis cache.
 */
export interface PublicUserProfile {
  id: string;
  email: string;
  username: string | null;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}
