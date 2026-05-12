'use client';

import Link from 'next/link';
import { Download } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Card, CardContent } from '@/components/ui/card';
import { ExportButton } from '@/features/exports/components/ExportButton';
import { ExportJobsList } from '@/features/exports/components/ExportJobsList';

export default function AgencyExportsPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Download className="h-6 w-6 text-(--color-primary)" />
              <h1 className="text-3xl font-bold tracking-tight">Exports</h1>
            </div>
            <nav className="flex flex-wrap gap-2 text-sm">
              <Link href="/agency" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Dashboard
              </Link>
              <Link href="/agency/analytics" className="rounded-md border border-(--color-border) px-3 py-1.5 hover:bg-(--color-accent)">
                Analytics
              </Link>
            </nav>
          </header>

          <div className="space-y-8">
            {/* Quick export actions */}
            <Card>
              <CardContent className="p-6">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
                  Generate New Export
                </h2>
                <p className="mb-4 text-sm text-(--color-muted-foreground)">
                  Files are generated asynchronously. You'll see them below when ready.
                </p>
                <div className="flex flex-wrap gap-3">
                  <ExportButton
                    type="PACKAGE_EXPORT"
                    format="CSV"
                    label="Packages (CSV)"
                  />
                  <ExportButton
                    type="PACKAGE_EXPORT"
                    format="EXCEL"
                    label="Packages (Excel)"
                  />
                  <ExportButton
                    type="ANALYTICS_EXPORT"
                    format="CSV"
                    label="Bookings (CSV)"
                  />
                  <ExportButton
                    type="ANALYTICS_EXPORT"
                    format="EXCEL"
                    label="Bookings (Excel)"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Export history */}
            <div>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
                Export History
              </h2>
              <ExportJobsList />
            </div>
          </div>
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
