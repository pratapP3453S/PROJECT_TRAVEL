'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CalendarCheck,
  DollarSign,
  Package,
  TrendingUp,
} from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useGetMyAgencyAnalyticsQuery } from '@/features/analytics/analytics.api';
import { StatCard } from '@/features/analytics/components/StatCard';
import { BookingTrendChart } from '@/features/analytics/components/BookingTrendChart';
import { TopPackagesTable } from '@/features/analytics/components/TopPackagesTable';
import { formatINR } from '@/lib/utils';

const DAY_OPTIONS = [7, 14, 30, 90];

function AgencyAnalyticsDashboard() {
  const [days, setDays] = useState(30);
  const { data, isLoading, isError } = useGetMyAgencyAnalyticsQuery({ days });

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
    return <p className="text-(--color-destructive)">Could not load analytics data.</p>;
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

      {/* KPI stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={DollarSign}
          label="Booking Payouts"
          value={formatINR(data.earnings.bookingPayouts)}
          sub="Revenue received from completed bookings"
          trend="up"
        />
        <StatCard
          icon={CalendarCheck}
          label="Total Bookings"
          value={data.bookingTrends.reduce((s, t) => s + t.count, 0)}
          sub={`Last ${days} days`}
        />
        <StatCard
          icon={Package}
          label="Packages"
          value={data.totalPackages}
          sub={`${data.publishedPackages} published`}
        />
        <StatCard
          icon={TrendingUp}
          label="Subscription"
          value={formatINR(data.earnings.subscriptionCharges)}
          sub="Charges this period"
          trend="down"
        />
      </div>

      {/* Booking trend chart */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
            Booking Trends
          </h2>
          <BookingTrendChart trends={data.bookingTrends} currency={data.earnings.currency} />
        </CardContent>
      </Card>

      {/* Earnings breakdown */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
            Earnings Breakdown
          </h2>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Booking Payouts', value: data.earnings.bookingPayouts },
              { label: 'Subscription Charges', value: data.earnings.subscriptionCharges },
              { label: 'Net Revenue', value: data.earnings.bookingPayouts - data.earnings.subscriptionCharges },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-(--color-border) p-4">
                <dt className="text-xs text-(--color-muted-foreground)">{item.label}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums">
                  {formatINR(item.value)}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {/* Top packages */}
      <Card>
        <CardContent className="p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
            Top Packages by Revenue
          </h2>
          <TopPackagesTable packages={data.topPackages} />
        </CardContent>
      </Card>

      {/* Export link */}
      <div className="flex justify-end">
        <Link
          href="/agency/exports"
          className="text-sm text-(--color-primary) hover:underline"
        >
          Export data as CSV / Excel →
        </Link>
      </div>
    </div>
  );
}

export default function AgencyAnalyticsPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-6 w-6 text-(--color-primary)" />
              <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
            </div>
            <nav className="flex flex-wrap gap-2 text-sm">
              <Link
                href="/agency"
                className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)"
              >
                Dashboard
              </Link>
              <Link
                href="/agency/packages"
                className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)"
              >
                Packages
              </Link>
              <Link
                href="/agency/exports"
                className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)"
              >
                Exports
              </Link>
            </nav>
          </header>
          <AgencyAnalyticsDashboard />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
