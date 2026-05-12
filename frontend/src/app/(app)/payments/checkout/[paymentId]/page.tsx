'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { CreditCard, Smartphone, Wallet, Building2, ShieldCheck, Loader2 } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { cn, formatINR } from '@/lib/utils';
import {
  usePaymentQuery,
  useSimulateMockWebhookMutation,
  useVerifyPaymentMutation,
} from '@/features/payment/payment.api';
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type PaymentProvider,
} from '@/features/payment/types';

/**
 * CheckoutPage — gateway-agnostic payment surface.
 *
 * Provider rendering branches on `payment.provider`:
 *   • MOCK     → renders a fake "select method → pay" card; the success
 *                button hits POST /payments/test/webhook and the page polls
 *                until the row turns SUCCEEDED.
 *   • RAZORPAY → would launch Razorpay Checkout JS (placeholder card).
 *   • STRIPE   → would mount Stripe Elements (placeholder card).
 *
 * Production wiring of Stripe Elements / Razorpay Checkout is left as a
 * follow-up — the mock UI here exercises the same `verify` round-trip the
 * real gateway redirects would use.
 */

const METHOD_ICONS: Record<PaymentMethod, React.ComponentType<{ className?: string }>> = {
  CARD: CreditCard,
  UPI: Smartphone,
  NETBANKING: Building2,
  WALLET: Wallet,
  OTHER: ShieldCheck,
};

function CheckoutBody() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const paymentId = (useParams<{ paymentId: string }>()?.paymentId ?? '') as string;
  // Poll every 3s while still pending — webhook usually overtakes this in dev.
  const { data: payment, isLoading } = usePaymentQuery(paymentId, {
    skip: !paymentId,
    pollingInterval: 3000,
  });
  const [simulate, { isLoading: simulating }] = useSimulateMockWebhookMutation();
  const [verify] = useVerifyPaymentMutation();
  const [chosen, setChosen] = useState<PaymentMethod>('CARD');

  if (isLoading || !payment) {
    return <Skeleton className="h-72 w-full" />;
  }

  if (payment.status === 'SUCCEEDED') {
    return <SuccessCard payment={payment} onContinue={() => router.replace('/agency/subscription')} />;
  }
  if (payment.status === 'FAILED' || payment.status === 'CANCELLED') {
    return <FailureCard payment={payment} onRetry={() => router.back()} />;
  }

  const provider = payment.provider as PaymentProvider;
  const methods: PaymentMethod[] =
    provider === 'RAZORPAY'
      ? ['CARD', 'UPI', 'NETBANKING', 'WALLET']
      : provider === 'STRIPE'
        ? ['CARD', 'NETBANKING', 'WALLET']
        : ['CARD', 'UPI', 'NETBANKING', 'WALLET'];

  const onMockPay = async (decision: 'success' | 'fail') => {
    try {
      await simulate({ paymentId, simulate: decision, method: chosen }).unwrap();
      // Optimistically push verify so the UI flips immediately.
      try {
        await verify({ id: paymentId, payload: { simulate: decision } }).unwrap();
      } catch {
        /* webhook will catch up via polling */
      }
      toast(dispatch, {
        title: decision === 'success' ? 'Payment captured.' : 'Payment failed.',
        variant: decision === 'success' ? 'success' : 'destructive',
      });
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Complete your payment</CardTitle>
            <Badge variant="outline">{provider}</Badge>
          </div>
          <CardDescription>
            Pay {formatINR(payment.amount)} via your preferred method. You will be redirected back
            once the payment is confirmed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <section className="grid gap-2 sm:grid-cols-2">
            {methods.map((m) => {
              const Icon = METHOD_ICONS[m];
              const selected = chosen === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChosen(m)}
                  className={cn(
                    'flex items-center gap-3 rounded-md border p-3 text-left text-sm transition',
                    selected
                      ? 'border-(--color-primary) bg-(--color-primary)/10'
                      : 'border-(--color-border) hover:bg-(--color-accent)/40',
                  )}
                >
                  <Icon className="h-4 w-4 text-(--color-primary)" />
                  <span className="flex-1 font-medium">{PAYMENT_METHOD_LABELS[m]}</span>
                </button>
              );
            })}
          </section>

          {provider === 'MOCK' && (
            <section className="space-y-3 rounded-md border border-dashed p-4">
              <p className="text-xs text-(--color-muted-foreground)">
                <strong>Mock gateway.</strong> No real money moves. Use the buttons below to
                simulate a successful or failed payment.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => onMockPay('success')}
                  disabled={simulating}
                  className="flex-1"
                >
                  {simulating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Processing…
                    </>
                  ) : (
                    `Pay ${formatINR(payment.amount)} via ${PAYMENT_METHOD_LABELS[chosen]}`
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onMockPay('fail')}
                  disabled={simulating}
                >
                  Simulate failure
                </Button>
              </div>
            </section>
          )}

          {provider === 'STRIPE' && (
            <section className="rounded-md border border-dashed p-4 text-sm text-(--color-muted-foreground)">
              Stripe Elements would mount here using <code>clientSecret</code>. The
              gateway-side success redirect calls <code>/payments/:id/verify</code> with the
              confirmed payment intent.
            </section>
          )}
          {provider === 'RAZORPAY' && (
            <section className="rounded-md border border-dashed p-4 text-sm text-(--color-muted-foreground)">
              Razorpay Checkout JS would launch here using <code>razorpayOrderId</code> +{' '}
              <code>publicKey</code>. UPI / cards / netbanking / wallets all flow through the
              same checkout modal.
            </section>
          )}

          <div className="flex items-center justify-between border-t pt-4 text-xs text-(--color-muted-foreground)">
            <span>Reference: {payment.providerRef ?? '—'}</span>
            <span>{payment.currency}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SuccessCard({
  payment,
  onContinue,
}: {
  payment: { amount: string; currency: string };
  onContinue: () => void;
}) {
  return (
    <Card className="border-emerald-300/50">
      <CardHeader>
        <CardTitle className="text-emerald-600">Payment successful 🎉</CardTitle>
        <CardDescription>
          We received {formatINR(payment.amount)}. Your subscription is being activated.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button onClick={onContinue}>Back to subscription</Button>
      </CardContent>
    </Card>
  );
}

function FailureCard({
  payment,
  onRetry,
}: {
  payment: { failureReason: string | null };
  onRetry: () => void;
}) {
  return (
    <Card className="border-(--color-destructive)/40">
      <CardHeader>
        <CardTitle className="text-(--color-destructive)">Payment failed</CardTitle>
        <CardDescription>{payment.failureReason ?? 'The gateway rejected the payment.'}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}

export default function CheckoutPage() {
  return (
    <AuthGate>
      <Container className="max-w-2xl">
        <CheckoutBody />
      </Container>
    </AuthGate>
  );
}
