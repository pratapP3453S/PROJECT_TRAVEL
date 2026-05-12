import { Badge } from '@/components/ui/badge';
import type { BookingStatus } from '../types';

const VARIANT: Record<BookingStatus, 'default' | 'secondary' | 'destructive' | 'success' | 'warning' | 'outline'> = {
  PENDING: 'warning',
  CONFIRMED: 'info' as never,
  COMPLETED: 'success',
  CANCELLED: 'destructive',
  REFUNDED: 'outline',
};

const LABEL: Record<BookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  REFUNDED: 'Refunded',
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge variant={VARIANT[status] as 'default'}>{LABEL[status]}</Badge>;
}
