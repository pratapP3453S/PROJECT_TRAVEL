'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CalendarCheck,
  Package,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DashboardStatsSkeleton } from '@/components/ui/skeleton';
import { useAdminDashboardQuery } from '@/features/admin/admin.api';

const QUICK_LINKS = [
  { href: '/admin/agencies', label: 'Agencies', icon: Building2 },
  { href: '/admin/wallet',   label: 'Wallet',   icon: Wallet },
  { href: '/admin/queues',   label: 'Queues',   icon: Zap },
  { href: '/admin/analytics',label: 'Analytics',icon: BarChart3 },
] as const;

function Dashboard() {
  const { data, isLoading, isError } = useAdminDashboardQuery();

  if (isLoading) return <DashboardStatsSkeleton count={4} />;
  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-(--color-destructive)/20 bg-(--color-destructive)/5 p-6 text-center text-sm text-(--color-destructive)">
        Could not load dashboard. Please refresh.
      </div>
    );
  }

  const cards: {
    icon: React.ElementType;
    label: string;
    value: string;
    sub?: string;
    href: string | null;
    color: string;
    bg: string;
  }[] = [
    {
      icon: Users,
      label: 'Total users',
      value: data.users.total.toLocaleString(),
      href: null,
      color: 'text-violet-500',
      bg: 'bg-violet-500/10',
    },
    {
      icon: Building2,
      label: 'Agencies',
      value: data.agencies.total.toLocaleString(),
      sub: `${data.agencies.pending} pending review`,
      href: '/admin/agencies',
      color: 'text-sky-500',
      bg: 'bg-sky-500/10',
    },
    {
      icon: Package,
      label: 'Packages',
      value: data.packages.total.toLocaleString(),
      sub: `${data.packages.published} published`,
      href: null,
      color: 'text-amber-500',
      bg: 'bg-amber-500/10',
    },
    {
      icon: CalendarCheck,
      label: 'Bookings',
      value: data.bookings.total.toLocaleString(),
      sub: `${data.bookings.pending} pending`,
      href: null,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.label} className="transition-all hover:shadow-md">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-(--color-muted-foreground)">
                {c.label}
              </span>
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${c.bg}`}>
                <c.icon className={`h-4 w-4 ${c.color}`} />
              </div>
            </div>
            <p className="text-3xl font-bold tabular-nums">{c.value}</p>
            {c.sub && (
              <p className="text-xs text-(--color-muted-foreground)">{c.sub}</p>
            )}
            {c.href && (
              <Button asChild variant="ghost" size="sm" className="-mx-2 gap-1 text-(--color-primary)">
                <Link href={c.href}>
                  Manage <ArrowRight className="h-3 w-3" />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function AdminHomePage() {
  return (
    <AuthGate>
      <RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>
        <Container>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin</h1>
              <p className="mt-0.5 text-sm text-(--color-muted-foreground)">Platform overview</p>
            </div>

            {/* Quick-link pills — scrollable on narrow screens */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hidden">
              {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl border border-(--color-border) bg-(--color-background) px-3 py-1.5 text-xs font-medium hover:bg-(--color-accent) transition-colors press-scale"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              ))}
            </div>
          </header>

          <Dashboard />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
