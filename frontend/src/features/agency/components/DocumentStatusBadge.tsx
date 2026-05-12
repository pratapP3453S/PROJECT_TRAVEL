import { Badge } from '@/components/ui/badge';
import type { AgencyDocumentStatus } from '../types';

const VARIANT: Record<
  AgencyDocumentStatus,
  'default' | 'secondary' | 'destructive' | 'success' | 'outline'
> = {
  PENDING_REVIEW: 'secondary',
  APPROVED: 'success',
  REJECTED: 'destructive',
};

const LABEL: Record<AgencyDocumentStatus, string> = {
  PENDING_REVIEW: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export function DocumentStatusBadge({ status }: { status: AgencyDocumentStatus }) {
  return <Badge variant={VARIANT[status]}>{LABEL[status]}</Badge>;
}
