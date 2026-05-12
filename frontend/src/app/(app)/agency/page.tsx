'use client';

import Link from 'next/link';
import { Calendar, Hash, Package, Plus, Users } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useMyAgencyQuery } from '@/features/agency/agency.api';
import { useMyAgencyPackagesQuery } from '@/features/packages/packages.api';
import { useAgencyBookingsQuery } from '@/features/bookings/bookings.api';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import { formatINR } from '@/lib/utils';

function Dashboard() {
  const agencyQuery = useMyAgencyQuery();
  const packagesQuery = useMyAgencyPackagesQuery({ page: 1, limit: 5 });
  const bookingsQuery = useAgencyBookingsQuery({ page: 1, limit: 5 });

  if (agencyQuery.isLoading) return <Skeleton className="h-32 w-full" />;

  if (agencyQuery.isError || !agencyQuery.data) {
    return (
      <Card>
        <CardContent className="space-y-3 p-8 text-center">
          <h2 className="text-lg font-semibold">Set up your agency profile</h2>
          <p className="text-sm text-(--color-muted-foreground)">
            Before you can publish packages and accept bookings, complete your agency profile.
          </p>
          <Button asChild>
            <Link href="/agency/onboarding">Get started</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const agency = agencyQuery.data;

  return (
    <div className="space-y-8">
      {agency.status !== 'VERIFIED' && (
        <Card className="border-amber-300/50 bg-amber-50 dark:bg-amber-900/20">
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm">
              Your agency is{' '}
              <strong>{agency.status.replace('_', ' ').toLowerCase()}</strong>. Upload your
              verification documents so admins can review.
            </p>
            <Button asChild size="sm">
              <Link href="/agency/documents">Upload documents</Link>
            </Button>
          </CardContent>
        </Card>
      )}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{agency.name}</h1>
          <p className="text-sm text-(--color-muted-foreground)">
            Status: <strong>{agency.status.replace('_', ' ').toLowerCase()}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/agency/subscription">Subscription</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/agency/wallet">Wallet</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/agency/analytics">Analytics</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/agency/exports">Exports</Link>
          </Button>
          <Button asChild>
            <Link href="/agency/packages/new">
              <Plus className="h-4 w-4" /> New package
            </Link>
          </Button>
        </div>
      </header>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            <Package className="mr-1 inline h-4 w-4" /> Your packages
          </h2>
          <Link href="/agency/packages" className="text-sm text-(--color-primary) hover:underline">
            View all
          </Link>
        </div>
        {packagesQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : packagesQuery.data && packagesQuery.data.items.length > 0 ? (
          <div className="space-y-2">
            {packagesQuery.data.items.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-(--color-muted-foreground)">
                      {p.status} • {p.bookingCount} bookings
                    </p>
                  </div>
                  <span className="font-semibold">{formatINR(p.price)}</span>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-(--color-muted-foreground)">
            No packages yet — create your first.
          </p>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            <Users className="mr-1 inline h-4 w-4" /> Recent bookings
          </h2>
        </div>
        {bookingsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : bookingsQuery.data && bookingsQuery.data.items.length > 0 ? (
          <div className="space-y-2">
            {bookingsQuery.data.items.map((b) => (
              <Card key={b.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium">{b.package?.title}</p>
                    <p className="text-xs text-(--color-muted-foreground)">
                      <Hash className="mr-1 inline h-3 w-3" />
                      {b.reference} •{' '}
                      <Calendar className="mr-1 inline h-3 w-3" />
                      {new Date(b.travelDate).toLocaleDateString()} • {b.groupSize} pax
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatINR(b.totalAmount)}</span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-(--color-muted-foreground)">
            No bookings yet.
          </p>
        )}
      </section>
    </div>
  );
}

export default function AgencyDashboardPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-4xl">
          <Dashboard />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
