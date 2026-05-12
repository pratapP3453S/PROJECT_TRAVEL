'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Building2,
  CalendarCheck,
  DollarSign,
  Users,
} from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useGetPlatformAnalyticsQuery } from '@/features/analytics/analytics.api';
import { StatCard } from '@/features/analytics/components/StatCard';
import { BookingTrendChart } from '@/features/analytics/components/BookingTrendChart';
import { formatINR } from '@/lib/utils';

const DAY_OPTIONS = [7, 14, 30, 90];

function PlatformDashboard() {
  const [days, setDays] = useState(30);
  const { data, isLoading, isError } = useGetPlatformAnalyticsQuery({ days });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return <p className="text-(--color-destructive)">Could not load platform analytics.</p>;
  }

  return (
    <div className="space-y-8">
      {/* Period selector */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-(--color-muted-foreground)">Period:</span>
        {DAY_OPTIONS.map((d) => (
          <button
            key={d}
            onClick={() => setDays(d)}
            className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
              days === d
                ? 'bg-(--color-primary) text-white'
                : 'border border-(--color-border) hover:bg-(--color-accent)'
            }`}
          >
            {d}d
          </button>
        ))}
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={DollarSign}
          label="Total Revenue"
          value={formatINR(data.totalRevenue)}
          sub={`Platform fees: ${formatINR(data.platformFees)}`}
          trend="up"
        />
        <StatCard
          icon={CalendarCheck}
          label="Bookings"
          value={data.totalBookings}
          sub={`${data.confirmedBookings} confirmed`}
        />
        <StatCard
          icon={Building2}
          label="Active Agencies"
          value={data.activeAgencies}
        />
        <StatCard
          icon={Users}
          label="Travellers"
          value={data.totalTravelers}
        />
      </div>

      {/* Booking trend chart */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
            Platform Booking Trends
          </h2>
          <BookingTrendChart trends={data.bookingTrends} />
        </CardContent>
      </Card>

      {/* Top agencies */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
            Top Agencies by Revenue
          </h2>
          {data.topAgencies.length === 0 ? (
            <p className="text-sm text-(--color-muted-foreground)">No data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-(--color-border) text-(--color-muted-foreground) text-xs uppercase">
                    <th className="pb-2 text-left font-medium">Agency</th>
                    <th className="pb-2 text-right font-medium">Revenue</th>
                    <th className="pb-2 text-right font-medium">% of total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topAgencies.map((a) => (
                    <tr key={a.agencyId} className="border-b border-(--color-border)/50 last:border-0">
                      <td className="py-2.5 pr-4 font-medium">{a.name}</td>
                      <td className="py-2.5 text-right tabular-nums">{formatINR(a.revenue)}</td>
                      <td className="py-2.5 text-right tabular-nums text-(--color-muted-foreground)">
                        {data.totalRevenue > 0
                          ? `${((a.revenue / data.totalRevenue) * 100).toFixed(1)}%`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <AuthGate>
      <RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>
        <Container>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-6 w-6 text-(--color-primary)" />
              <h1 className="text-3xl font-bold tracking-tight">Platform Analytics</h1>
            </div>
            <nav className="flex flex-wrap gap-2 text-sm">
              <Link href="/admin" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Dashboard
              </Link>
              <Link href="/admin/agencies" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Agencies
              </Link>
              <Link href="/admin/wallet" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Wallet
              </Link>
              <Link href="/admin/queues" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Queues
              </Link>
            </nav>
          </header>
          <PlatformDashboard />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
