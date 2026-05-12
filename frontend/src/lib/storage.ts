/**
 * Token storage helpers.
 *
 * Tokens live in localStorage for the MVP. For production you should move
 * the refresh token to an HttpOnly cookie and keep the access token in
 * memory — wiring stays the same since reads/writes go through this module.
 */
const ACCESS = 'tripkar.accessToken';
const REFRESH = 'tripkar.refreshToken';

export const tokenStorage = {
  getAccess(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACCESS);
  },
  getRefresh(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(REFRESH);
  },
  set(access: string, refresh: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCESS, access);
    localStorage.setItem(REFRESH, refresh);
  },
  clear(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};
