export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'AGENCY' | 'TRAVELER' | 'USER';
export type RegistrationRole = 'TRAVELER' | 'AGENCY';

export interface PublicUser {
  id: string;
  email: string;
  username?: string | null;
  firstName: string;
  lastName: string;
  role: Role;
  avatar: string | null;
  bio?: string | null;
  location?: string | null;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: PublicUser;
  tokens: AuthTokens;
}

/** Sentinel returned by /auth/login when 2FA is required. */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  email: string;
  ttlMinutes: number;
}

export type LoginResult = AuthResponse | TwoFactorChallenge;

/** Type guard — branches login flow at the call site. */
export function isTwoFactorChallenge(r: LoginResult): r is TwoFactorChallenge {
  return (r as TwoFactorChallenge).twoFactorRequired === true;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: RegistrationRole;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface ResendVerificationRequest {
  email: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}

export interface VerifyTwoFactorLoginRequest {
  email: string;
  code: string;
}

export interface DisableTwoFactorRequest {
  password: string;
}
