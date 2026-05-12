'use client';

import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Skeleton } from '@/components/ui/skeleton';
import { TransactionsTable } from '@/features/wallet/components/TransactionsTable';
import { WalletCard } from '@/features/wallet/components/WalletCard';
import {
  usePlatformWalletQuery,
  usePlatformWalletTransactionsQuery,
} from '@/features/wallet/wallet.api';

function PlatformWalletBody() {
  const { data: wallet, isLoading } = usePlatformWalletQuery();
  const { data: txs, isLoading: txLoading } = usePlatformWalletTransactionsQuery({
    page: 1,
    limit: 25,
  });
  if (isLoading || !wallet) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="space-y-6">
      <WalletCard
        wallet={wallet}
        label="Platform fees collected"
        description="Every booking pays a commission per the agency's plan. Settlements show up here."
      />
      <h2 className="mt-6 text-lg font-semibold">Ledger</h2>
      <TransactionsTable items={txs?.items} isLoading={txLoading} />
    </div>
  );
}

export default function AdminPlatformWalletPage() {
  return (
    <AuthGate>
      <RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>
        <Container className="max-w-3xl">
          <h1 className="mb-6 text-3xl font-bold tracking-tight">Platform wallet</h1>
          <PlatformWalletBody />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
