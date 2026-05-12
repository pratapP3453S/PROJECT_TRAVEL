'use client';

import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { Skeleton } from '@/components/ui/skeleton';
import { TransactionsTable } from '@/features/wallet/components/TransactionsTable';
import { WalletCard } from '@/features/wallet/components/WalletCard';
import {
  useMyWalletQuery,
  useMyWalletTransactionsQuery,
} from '@/features/wallet/wallet.api';

function TravelerWalletBody() {
  const { data: wallet, isLoading } = useMyWalletQuery();
  const { data: txs, isLoading: txLoading } = useMyWalletTransactionsQuery({ page: 1, limit: 25 });

  if (isLoading || !wallet) return <Skeleton className="h-40 w-full" />;
  return (
    <div className="space-y-6">
      <WalletCard
        wallet={wallet}
        label="Available balance"
        description="Refunds, cashback and future referral rewards land here."
      />
      <h2 className="mt-6 text-lg font-semibold">Recent activity</h2>
      <TransactionsTable items={txs?.items} isLoading={txLoading} />
    </div>
  );
}

export default function TravelerWalletPage() {
  return (
    <AuthGate>
      <Container className="max-w-3xl">
        <h1 className="mb-6 text-3xl font-bold tracking-tight">Wallet</h1>
        <TravelerWalletBody />
      </Container>
    </AuthGate>
  );
}
