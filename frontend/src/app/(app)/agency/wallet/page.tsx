'use client';

import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Skeleton } from '@/components/ui/skeleton';
import { TransactionsTable } from '@/features/wallet/components/TransactionsTable';
import { WalletCard } from '@/features/wallet/components/WalletCard';
import {
  useAgencyWalletQuery,
  useAgencyWalletTransactionsQuery,
} from '@/features/wallet/wallet.api';

function AgencyWalletBody() {
  const { data: wallet, isLoading } = useAgencyWalletQuery();
  const { data: txs, isLoading: txLoading } = useAgencyWalletTransactionsQuery({
    page: 1,
    limit: 25,
  });

  if (isLoading || !wallet) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="space-y-6">
      <WalletCard
        wallet={wallet}
        label="Agency balance"
        description="Booking payouts land here. Subscription deductions and admin adjustments leave from here."
      />
      <h2 className="mt-6 text-lg font-semibold">Ledger</h2>
      <TransactionsTable items={txs?.items} isLoading={txLoading} />
    </div>
  );
}

export default function AgencyWalletPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-3xl">
          <h1 className="mb-6 text-3xl font-bold tracking-tight">Agency wallet</h1>
          <AgencyWalletBody />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
