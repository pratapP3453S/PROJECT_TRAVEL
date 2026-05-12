'use client';

import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { AgencyDocumentsPanel } from '@/features/agency/components/AgencyDocumentsPanel';

export default function AgencyDocumentsPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-3xl">
          <div className="mb-6 space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">Verification documents</h1>
            <p className="text-sm text-(--color-muted-foreground)">
              Upload your business documents so admins can verify your agency.
            </p>
          </div>
          <AgencyDocumentsPanel />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
