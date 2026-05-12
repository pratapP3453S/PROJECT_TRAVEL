'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useDeletePackageMutation,
  useMyAgencyPackagesQuery,
} from '@/features/packages/packages.api';
import { formatINR } from '@/lib/utils';

function MyPackages() {
  const { data, isLoading } = useMyAgencyPackagesQuery({ page: 1, limit: 50 });
  const [removePackage, { isLoading: removing }] = useDeletePackageMutation();

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (!data || data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-10 text-center text-sm text-(--color-muted-foreground)">
        No packages yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {data.items.map((p) => (
        <Card key={p.id}>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Link href={`/packages/${p.slug}`} className="font-medium hover:underline">
                  {p.title}
                </Link>
                <Badge variant={p.status === 'PUBLISHED' ? 'success' : 'secondary'}>
                  {p.status}
                </Badge>
              </div>
              <p className="text-xs text-(--color-muted-foreground)">
                {p.durationDays} days • {p.bookingCount} bookings • {formatINR(p.price)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => removePackage(p.id)}
              disabled={removing}
            >
              Delete
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function AgencyPackagesPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-3xl">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-3xl font-bold tracking-tight">Packages</h1>
            <Button asChild>
              <Link href="/agency/packages/new">
                <Plus className="h-4 w-4" /> New
              </Link>
            </Button>
          </div>
          <MyPackages />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
