'use client';

import { useAppSelector } from '@/store/hooks';
import { useMeQuery } from '../auth.api';
import type { PublicUser } from '../types';

/**
 * useCurrentUser — convenience hook that bridges the Redux auth slice and
 * the `/users/me` query.
 *
 * Returns the freshest known user (from the slice — kept in sync by the
 * `me` query's `onQueryStarted`) plus the boolean `isLoading` for callers
 * that need to render a skeleton.
 */
export function useCurrentUser(): {
  user: PublicUser | null;
  isLoading: boolean;
  isHydrated: boolean;
} {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const user = useAppSelector((s) => s.auth.user);
  const isHydrated = useAppSelector((s) => s.auth.hydrated);
  const { isLoading } = useMeQuery(undefined, { skip: !accessToken });
  return { user, isLoading, isHydrated };
}
