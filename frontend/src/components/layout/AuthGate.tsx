'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMeQuery } from '@/features/auth/auth.api';
import { useAppSelector } from '@/store/hooks';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * AuthGate — client-side auth wall.
 *
 * While the Redux store hydrates from localStorage and the /users/me request
 * is in-flight, renders a full-page skeleton so the user sees immediate
 * feedback rather than a blank flash.
 *
 * Redirects to /login when no access token is found or the session is invalid.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const hydrated = useAppSelector((s) => s.auth.hydrated);
  const { isLoading, isError } = useMeQuery(undefined, { skip: !accessToken });

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken || isError) {
      router.replace('/login');
    }
  }, [hydrated, accessToken, isError, router]);

  if (!hydrated || (accessToken && isLoading)) {
    return <AuthGateSkeleton />;
  }

  if (!accessToken) return null;
  return <>{children}</>;
}

/** Skeleton that mimics a typical page header + content block while auth resolves. */
function AuthGateSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6" aria-busy="true" aria-label="Loading…">
      {/* Page title + action */}
      <div className="mb-6 flex items-center justify-between">
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
      {/* Stat cards row */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
      {/* Content block */}
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}
