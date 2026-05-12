'use client';

import { Activity, Coins, PackageOpen, RefreshCcw, Wallet } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  useFailedJobsQuery,
  useQueueStatusQuery,
  useRetryJobMutation,
  useTriggerPackageExpirationMutation,
  useTriggerSubscriptionDeductionMutation,
  useTriggerWalletSettlementMutation,
} from '@/features/admin/jobs.api';

function QueueStatusGrid() {
  const { data, isLoading } = useQueueStatusQuery(undefined, { pollingInterval: 5000 });
  if (isLoading || !data) return <Skeleton className="h-32 w-full" />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {data.map((q) => (
        <Card key={q.name}>
          <CardContent className="space-y-2 p-4">
            <p className="text-xs uppercase tracking-wide text-(--color-muted-foreground)">{q.name}</p>
            <div className="grid grid-cols-3 gap-1 text-xs">
              <Stat label="wait" value={q.counts.waiting} />
              <Stat label="active" value={q.counts.active} />
              <Stat label="done" value={q.counts.completed} />
              <Stat label="fail" value={q.counts.failed} tone="bad" />
              <Stat label="delay" value={q.counts.delayed} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'bad' }) {
  return (
    <span
      className={`flex flex-col rounded p-1 ${
        tone === 'bad' && value > 0
          ? 'bg-(--color-destructive)/15 text-(--color-destructive)'
          : 'bg-(--color-muted)'
      }`}
    >
      <span className="text-[10px] uppercase tracking-wider opacity-70">{label}</span>
      <span className="font-semibold">{value}</span>
    </span>
  );
}

function FailedJobsList() {
  const dispatch = useAppDispatch();
  const { data, isLoading } = useFailedJobsQuery({ perQueue: 25 });
  const [retry, { isLoading: retrying }] = useRetryJobMutation();

  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!data?.length) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-(--color-muted-foreground)">
        No failed jobs.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {data.map((j) => (
        <Card key={`${j.queue}:${j.jobId}`}>
          <CardContent className="flex items-start justify-between gap-3 p-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="destructive">{j.queue}</Badge>
                <p className="font-medium">{j.name}</p>
                <p className="text-xs text-(--color-muted-foreground)">attempts: {j.attemptsMade}</p>
              </div>
              {j.failedReason && (
                <p className="text-xs text-(--color-destructive)">{j.failedReason}</p>
              )}
              <pre className="overflow-x-auto rounded bg-(--color-muted) p-2 text-[10px]">
                {JSON.stringify(j.data, null, 2)}
              </pre>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await retry({ queue: j.queue, jobId: j.jobId }).unwrap();
                  toast(dispatch, { title: 'Job re-queued.', variant: 'success' });
                } catch (err) {
                  toastError(dispatch, err);
                }
              }}
              disabled={retrying}
            >
              <RefreshCcw className="h-3 w-3" /> Retry
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ManualTriggers() {
  const dispatch = useAppDispatch();
  const [triggerSubs, subsState] = useTriggerSubscriptionDeductionMutation();
  const [triggerPkg, pkgState] = useTriggerPackageExpirationMutation();
  const [triggerWallet, walletState] = useTriggerWalletSettlementMutation();

  const wrap = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      const res = await fn();
      toast(dispatch, { title: msg, description: JSON.stringify(res), variant: 'success' });
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Button
        variant="outline"
        onClick={() => wrap(() => triggerSubs().unwrap(), 'Subscription deduction sweep enqueued')}
        disabled={subsState.isLoading}
      >
        <Coins className="h-4 w-4" /> Subscription deduction
      </Button>
      <Button
        variant="outline"
        onClick={() => wrap(() => triggerPkg().unwrap(), 'Package expiration sweep enqueued')}
        disabled={pkgState.isLoading}
      >
        <PackageOpen className="h-4 w-4" /> Package expiration
      </Button>
      <Button
        variant="outline"
        onClick={() => wrap(() => triggerWallet().unwrap(), 'Wallet reconciliation done')}
        disabled={walletState.isLoading}
      >
        <Wallet className="h-4 w-4" /> Wallet settlement
      </Button>
    </div>
  );
}

export default function AdminQueuesPage() {
  return (
    <AuthGate>
      <RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>
        <Container>
          <header className="mb-6 flex items-center gap-3">
            <Activity className="h-6 w-6" />
            <h1 className="text-3xl font-bold tracking-tight">Queues</h1>
          </header>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Status</h2>
            <QueueStatusGrid />
          </section>
          <section className="mt-8 space-y-3">
            <h2 className="text-lg font-semibold">Manual triggers</h2>
            <p className="text-xs text-(--color-muted-foreground)">
              Same code paths as the scheduled crons. Use these to test flows without waiting.
            </p>
            <ManualTriggers />
          </section>
          <section className="mt-8 space-y-3">
            <h2 className="text-lg font-semibold">Failed jobs</h2>
            <FailedJobsList />
          </section>
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
