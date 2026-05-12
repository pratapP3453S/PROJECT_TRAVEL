'use client';

import { useRouter } from 'next/navigation';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  defaultFeatureBulletsFor,
  PlanCard,
} from '@/features/subscription/components/PlanCard';
import {
  useMySubscriptionQuery,
  usePlansQuery,
  useStartCheckoutMutation,
} from '@/features/subscription/subscription.api';
import type { SubscriptionPlan } from '@/features/subscription/types';

function PlansGrid() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { data: plans, isLoading: plansLoading } = usePlansQuery();
  const { data: current, isLoading: meLoading } = useMySubscriptionQuery();
  const [startCheckout, { isLoading: starting }] = useStartCheckoutMutation();

  const onSelect = async (plan: SubscriptionPlan) => {
    try {
      const intent = await startCheckout({ planId: plan.id }).unwrap();
      router.push(`/payments/checkout/${intent.payment.id}`);
    } catch (err) {
      toastError(dispatch, err, 'Could not start checkout.');
    }
  };

  if (plansLoading || meLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-80 w-full" />
        ))}
      </div>
    );
  }
  if (!plans?.length) return <p>No plans available.</p>;

  // Featured = mid-tier (Growth) by convention. Tweak as the catalogue grows.
  const featuredCode = 'GROWTH';

  return (
    <>
      {current && (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-(--color-muted-foreground)">Current plan</p>
              <p className="text-lg font-semibold">{current.plan?.name ?? '—'}</p>
              <p className="text-xs text-(--color-muted-foreground)">
                Renews {new Date(current.expiresAt).toLocaleDateString()} •{' '}
                <span
                  className={
                    current.status === 'PAST_DUE'
                      ? 'text-(--color-destructive)'
                      : 'text-emerald-600'
                  }
                >
                  {current.status}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            features={defaultFeatureBulletsFor(plan)}
            isCurrent={current?.planId === plan.id && current.status === 'ACTIVE'}
            isFeatured={plan.code === featuredCode}
            isLoading={starting}
            onSelect={onSelect}
          />
        ))}
      </div>
    </>
  );
}

export default function AgencySubscriptionPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container>
          <header className="mb-8 space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">Subscription</h1>
            <p className="text-sm text-(--color-muted-foreground)">
              Pick a plan that matches how often you publish. You can switch any time.
            </p>
          </header>
          <PlansGrid />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
