'use client';

import Link from 'next/link';
import { Calendar, FileText, Hash, Package, Users } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { AuthGate } from '@/components/layout/AuthGate';
import { Button } from '@/components/ui/button';
import { BookingItemSkeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/utils';
import { toast, toastError } from '@/lib/toast';
import { useAppDispatch } from '@/store/hooks';
import {
  useCancelBookingMutation,
  useMyBookingsQuery,
} from '@/features/bookings/bookings.api';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import { useRequestInvoiceMutation } from '@/features/invoices/invoices.api';

function BookingsList() {
  const dispatch = useAppDispatch();
  const { data, isLoading, isError } = useMyBookingsQuery({ page: 1, limit: 20 });
  const [cancel, { isLoading: cancelling }] = useCancelBookingMutation();
  const [requestInvoice, { isLoading: invoicing }] = useRequestInvoiceMutation();

  const handleInvoice = async (bookingId: string) => {
    try {
      await requestInvoice(bookingId).unwrap();
      toast(dispatch, { title: 'Invoice queued', description: 'Your invoice will be ready shortly.' });
    } catch (err) {
      toastError(dispatch, err, 'Could not generate invoice.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3" aria-label="Loading bookings…" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <BookingItemSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (isError) return <p className="text-(--color-destructive)">Could not load bookings.</p>;

  if (!data || data.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-(--color-border) p-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-(--color-muted)">
          <Package className="h-7 w-7 text-(--color-muted-foreground)" />
        </div>
        <div>
          <p className="font-semibold">No trips booked yet</p>
          <p className="mt-1 text-sm text-(--color-muted-foreground)">
            Discover amazing packages and book your next adventure.
          </p>
        </div>
        <Button asChild size="sm">
          <Link href="/packages">Browse packages</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {data.items.map((b) => (
        <div
          key={b.id}
          className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card) transition-shadow hover:shadow-md"
        >
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold leading-tight">{b.package?.title ?? 'Booking'}</h3>
                <BookingStatusBadge status={b.status} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-(--color-muted-foreground)">
                <span className="inline-flex items-center gap-1">
                  <Hash className="h-3 w-3" />
                  {b.reference}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(b.travelDate).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  })}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {b.groupSize} {b.groupSize === 1 ? 'person' : 'people'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <span className="text-base font-bold text-(--color-primary)">{formatINR(b.totalAmount)}</span>

              {(b.status === 'CONFIRMED' || b.status === 'COMPLETED') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleInvoice(b.id)}
                  disabled={invoicing}
                  title="Generate invoice"
                  className="h-9 w-9 rounded-xl p-0"
                >
                  <FileText className="h-4 w-4" />
                </Button>
              )}
              {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => cancel(b.id)}
                  disabled={cancelling}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function BookingsPage() {
  return (
    <AuthGate>
      <Container className="max-w-3xl">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your trips</h1>
            <p className="mt-0.5 text-sm text-(--color-muted-foreground)">All your bookings in one place</p>
          </div>
          <Button asChild size="sm" className="rounded-xl">
            <Link href="/packages">+ Book a trip</Link>
          </Button>
        </header>
        <BookingsList />
      </Container>
    </AuthGate>
  );
}
