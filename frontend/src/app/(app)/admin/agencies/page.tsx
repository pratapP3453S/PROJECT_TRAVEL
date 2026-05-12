'use client';

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  useAdminApproveAgencyMutation,
  useAdminPendingAgenciesQuery,
  useAdminRejectAgencyMutation,
} from '@/features/admin/admin.api';
import {
  useReviewAgencyDocumentMutation,
} from '@/features/agency/agency.api';
import { DOCUMENT_TYPE_LABELS, type AgencyDocument } from '@/features/agency/types';
import { DocumentStatusBadge } from '@/features/agency/components/DocumentStatusBadge';

function PendingList() {
  const { data, isLoading, isError } = useAdminPendingAgenciesQuery({ page: 1, limit: 20 });
  const dispatch = useAppDispatch();
  const [approve, { isLoading: approving }] = useAdminApproveAgencyMutation();
  const [reject, { isLoading: rejecting }] = useAdminRejectAgencyMutation();
  const [reviewDoc, { isLoading: reviewing }] = useReviewAgencyDocumentMutation();
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  if (isLoading) return <Skeleton className="h-60 w-full" />;
  if (isError) return <p className="text-(--color-destructive)">Could not load pending list.</p>;
  if (!data || data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-10 text-center text-sm text-(--color-muted-foreground)">
        Inbox zero — no agencies awaiting verification.
      </p>
    );
  }

  const onApprove = async (id: string) => {
    try {
      await approve(id).unwrap();
      toast(dispatch, { title: 'Agency approved.', variant: 'success' });
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  const onSubmitReject = async (id: string) => {
    try {
      await reject({ id, reason: rejectReason || undefined }).unwrap();
      toast(dispatch, { title: 'Agency rejected.', variant: 'success' });
      setRejectingId(null);
      setRejectReason('');
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  const onReviewDoc = async (
    doc: AgencyDocument,
    decision: 'APPROVED' | 'REJECTED',
  ) => {
    try {
      await reviewDoc({
        id: doc.id,
        agencyId: doc.agencyId,
        decision,
        reviewerNotes:
          decision === 'REJECTED' ? 'Please re-upload at higher resolution.' : undefined,
      }).unwrap();
      toast(dispatch, {
        title: `Document ${decision.toLowerCase()}.`,
        variant: decision === 'APPROVED' ? 'success' : 'default',
      });
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  return (
    <div className="space-y-4">
      {data.items.map((a) => (
        <Card key={a.id}>
          <CardContent className="space-y-4 p-5">
            <header className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{a.name}</h2>
                <p className="text-sm text-(--color-muted-foreground)">
                  {a.city}, {a.state} • Owner: {a.owner.firstName} {a.owner.lastName} (
                  {a.owner.email})
                </p>
              </div>
              <Badge variant="secondary">{a.status}</Badge>
            </header>

            {a.description && (
              <p className="text-sm text-(--color-muted-foreground)">{a.description}</p>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-(--color-muted-foreground)">
                Documents ({a.documents.length})
              </p>
              {a.documents.length === 0 && (
                <p className="text-xs italic text-(--color-muted-foreground)">
                  No documents uploaded yet.
                </p>
              )}
              {a.documents.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2"
                >
                  <div className="space-y-0.5 text-sm">
                    <p className="font-medium">{DOCUMENT_TYPE_LABELS[d.type]}</p>
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-(--color-primary) hover:underline"
                    >
                      Open file ↗
                    </a>
                    {d.reviewerNotes && (
                      <p className="text-xs italic text-(--color-muted-foreground)">
                        {d.reviewerNotes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <DocumentStatusBadge status={d.status} />
                    {d.status === 'PENDING_REVIEW' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onReviewDoc(d, 'APPROVED')}
                          disabled={reviewing}
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onReviewDoc(d, 'REJECTED')}
                          disabled={reviewing}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {rejectingId === a.id ? (
              <div className="space-y-2 border-t pt-4">
                <Textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reason for rejection (will be emailed to the owner)…"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRejectingId(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => onSubmitReject(a.id)}
                    disabled={rejecting}
                  >
                    {rejecting ? 'Rejecting…' : 'Confirm reject'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRejectingId(a.id)}
                  disabled={rejecting}
                >
                  Reject…
                </Button>
                <Button size="sm" onClick={() => onApprove(a.id)} disabled={approving}>
                  Approve agency
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function AdminAgenciesPage() {
  return (
    <AuthGate>
      <RoleGate roles={['ADMIN', 'SUPER_ADMIN']}>
        <Container className="max-w-4xl">
          <h1 className="mb-6 text-3xl font-bold tracking-tight">Agency verification queue</h1>
          <PendingList />
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
