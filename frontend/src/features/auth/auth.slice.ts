import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthResponse, PublicUser, TwoFactorChallenge } from './types';

/**
 * AuthState — what the rest of the app reads from Redux about the session.
 *
 * `pendingTwoFactor` is the bridge between `POST /auth/login` returning a
 * 2FA challenge and the `/login/2fa` page completing it. We never persist
 * this to localStorage — it is intentionally lost on refresh so a stale
 * challenge cannot be replayed after the OTP TTL.
 */
interface AuthState {
  user: PublicUser | null;
  accessToken: string | null;
  pendingTwoFactor: TwoFactorChallenge | null;
  /** True after the StoreProvider has tried to read tokens from storage. */
  hydrated: boolean;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  pendingTwoFactor: null,
  hydrated: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Replays the access token discovered in localStorage on app boot. */
    hydrated(state, action: PayloadAction<{ accessToken: string }>) {
      state.accessToken = action.payload.accessToken;
      state.hydrated = true;
    },
    signedIn(state, action: PayloadAction<AuthResponse>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.tokens.accessToken;
      state.pendingTwoFactor = null;
      state.hydrated = true;
    },
    twoFactorChallengeIssued(state, action: PayloadAction<TwoFactorChallenge>) {
      // No tokens yet — we only remember the challenge so the next page can
      // prefill the email field and show the TTL.
      state.pendingTwoFactor = action.payload;
    },
    twoFactorChallengeCleared(state) {
      state.pendingTwoFactor = null;
    },
    profileLoaded(state, action: PayloadAction<PublicUser>) {
      state.user = action.payload;
      state.hydrated = true;
    },
    signedOut(state) {
      state.user = null;
      state.accessToken = null;
      state.pendingTwoFactor = null;
      state.hydrated = true;
    },
  },
});

export const authActions = authSlice.actions;
export const authReducer = authSlice.reducer;
