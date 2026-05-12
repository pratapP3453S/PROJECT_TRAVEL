import { api } from '@/store/api/api';
import { tokenStorage } from '@/lib/storage';
import { authActions } from './auth.slice';
import type {
  AuthResponse,
  DisableTwoFactorRequest,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResult,
  PublicUser,
  RegisterRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  TwoFactorChallenge,
  VerifyEmailRequest,
  VerifyTwoFactorLoginRequest,
} from './types';
import { isTwoFactorChallenge } from './types';

/**
 * Auth endpoints. Side-effects (token storage, slice updates) are colocated
 * in `onQueryStarted` so call sites only have to dispatch the mutation.
 *
 * The login mutation has special handling: the result can be either an
 * AuthResponse (sign-in done) or a TwoFactorChallenge (sign-in pending OTP).
 */
export const authApi = api.injectEndpoints({
  endpoints: (build) => ({
    register: build.mutation<AuthResponse, RegisterRequest>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Profile'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          tokenStorage.set(data.tokens.accessToken, data.tokens.refreshToken);
          dispatch(authActions.signedIn(data));
        } catch {
          /* surfaced via call site */
        }
      },
    }),

    login: build.mutation<LoginResult, LoginRequest>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Profile'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (isTwoFactorChallenge(data)) {
            dispatch(authActions.twoFactorChallengeIssued(data));
          } else {
            tokenStorage.set(data.tokens.accessToken, data.tokens.refreshToken);
            dispatch(authActions.signedIn(data));
          }
        } catch {
          /* surfaced via call site */
        }
      },
    }),

    verifyTwoFactorLogin: build.mutation<AuthResponse, VerifyTwoFactorLoginRequest>({
      query: (body) => ({ url: '/auth/2fa/verify', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Profile'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          tokenStorage.set(data.tokens.accessToken, data.tokens.refreshToken);
          dispatch(authActions.signedIn(data));
        } catch {
          /* surfaced via call site */
        }
      },
    }),

    logout: build.mutation<null, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Auth', 'Profile', 'Post', 'Booking', 'Follow'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          tokenStorage.clear();
          dispatch(authActions.signedOut());
        }
      },
    }),

    me: build.query<PublicUser, void>({
      query: () => ({ url: '/users/me', method: 'GET' }),
      providesTags: ['Profile'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authActions.profileLoaded(data));
        } catch {
          /* not signed in — nothing to do */
        }
      },
    }),

    updateMe: build.mutation<PublicUser, Partial<PublicUser>>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
      invalidatesTags: ['Profile'],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authActions.profileLoaded(data));
        } catch {
          /* surfaced via call site */
        }
      },
    }),

    // ─── Email verification ────────────────────────────────────────────────
    verifyEmail: build.mutation<null, VerifyEmailRequest>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
      invalidatesTags: ['Profile'],
    }),
    resendVerification: build.mutation<{ ttlMinutes: number }, ResendVerificationRequest>({
      query: (body) => ({ url: '/auth/verify-email/resend', method: 'POST', body }),
    }),

    // ─── Password reset ────────────────────────────────────────────────────
    forgotPassword: build.mutation<null, ForgotPasswordRequest>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: build.mutation<null, ResetPasswordRequest>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),

    // ─── 2FA toggle ────────────────────────────────────────────────────────
    enableTwoFactor: build.mutation<null, void>({
      query: () => ({ url: '/auth/2fa/enable', method: 'POST' }),
      invalidatesTags: ['Profile'],
    }),
    disableTwoFactor: build.mutation<null, DisableTwoFactorRequest>({
      query: (body) => ({ url: '/auth/2fa/disable', method: 'POST', body }),
      invalidatesTags: ['Profile'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useVerifyTwoFactorLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useUpdateMeMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useEnableTwoFactorMutation,
  useDisableTwoFactorMutation,
} = authApi;

// Re-export the type guard for convenience at call sites.
export { isTwoFactorChallenge } from './types';
export type { TwoFactorChallenge };
