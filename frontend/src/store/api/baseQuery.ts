import {
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react';
import { tokenStorage } from '@/lib/storage';
import type { ApiErrorEnvelope, ApiSuccess, NormalizedApiError } from '@/lib/types/api';
import { authActions } from '@/features/auth/auth.slice';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5001/api/v1';

/** Raw fetcher: stamps Bearer + Idempotency-Key on mutations. */
const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: (headers, { type, endpoint }) => {
    const access = tokenStorage.getAccess();
    if (access) headers.set('Authorization', `Bearer ${access}`);

    // Generate a per-request Idempotency-Key for mutations so the backend
    // dedup window can collapse accidental retries (e.g. double-click submit).
    if (type === 'mutation' && typeof crypto !== 'undefined') {
      headers.set('Idempotency-Key', `${endpoint}-${crypto.randomUUID()}`);
    }
    return headers;
  },
});

/**
 * Refresh token coordinator — single in-flight refresh request shared across
 * any number of concurrent 401 responses, so a burst of expired calls only
 * triggers one /auth/refresh round-trip.
 */
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: refresh }),
      });
      if (!res.ok) return null;
      const envelope = (await res.json()) as ApiSuccess<{
        accessToken: string;
        refreshToken: string;
      }>;
      tokenStorage.set(envelope.data.accessToken, envelope.data.refreshToken);
      return envelope.data.accessToken;
    } catch {
      return null;
    } finally {
      // small delay so other waiters resolve before the slot reopens
      setTimeout(() => (refreshPromise = null), 0);
    }
  })();

  return refreshPromise;
}

/**
 * baseQueryWithReauth — wraps fetchBaseQuery with:
 *  1) envelope unwrap (response.data → endpoint return value),
 *  2) typed error normalization,
 *  3) one-shot 401 retry via /auth/refresh.
 */
export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  NormalizedApiError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      tokenStorage.clear();
      api.dispatch(authActions.signedOut());
    }
  }

  if (result.error) {
    return { error: normalizeError(result.error) };
  }

  // Unwrap the envelope: callers consume `data` directly.
  const envelope = result.data as ApiSuccess<unknown> | undefined;
  if (envelope && typeof envelope === 'object' && 'data' in envelope) {
    return {
      data: envelope.data,
      meta: { envelope }, // keep full envelope on meta for pagination/debug
    };
  }
  return { data: result.data };
};

function normalizeError(err: FetchBaseQueryError): NormalizedApiError {
  if (typeof err.status === 'number') {
    const body = err.data as ApiErrorEnvelope | undefined;
    return {
      status: err.status,
      code: body?.error?.code ?? 'ERR_UNKNOWN',
      name: body?.error?.name ?? 'ApiError',
      message: body?.error?.message ?? 'An unexpected error occurred.',
      fields: body?.error?.fields,
    };
  }
  return {
    status: 0,
    code: 'ERR_NETWORK',
    name: 'NetworkError',
    message: 'Could not reach the server. Check your connection.',
  };
}
