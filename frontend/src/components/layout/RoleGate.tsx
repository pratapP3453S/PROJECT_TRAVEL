'use client';

import { useAppSelector } from '@/store/hooks';
import type { Role } from '@/features/auth/types';

/**
 * Renders children only when the signed-in user has one of `roles`.
 * Use INSIDE an AuthGate so the user is guaranteed to be loaded.
 */
export function RoleGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const user = useAppSelector((s) => s.auth.user);
  if (!user || !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-md p-8 text-center text-(--color-muted-foreground)">
        You don’t have permission to view this page.
      </div>
    );
  }
  return <>{children}</>;
}
