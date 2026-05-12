'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  useMyAgencyDocumentsQuery,
  useUploadAgencyDocumentMutation,
} from '../agency.api';
import {
  DOCUMENT_TYPE_LABELS,
  REQUIRED_DOCUMENT_TYPES,
  type AgencyDocument,
  type AgencyDocumentType,
} from '../types';
import { DocumentStatusBadge } from './DocumentStatusBadge';

/**
 * AgencyDocumentsPanel — full owner-side documents UI.
 *
 * Render strategy:
 *  • Required types always show as a row, even when missing — that row is
 *    the upload affordance.
 *  • Optional types (uploaded but not required) show below.
 *  • The "file URL" input is intentionally a plain text field for now: the
 *    full upload pipeline lives in the existing Upload module — wiring the
 *    presigned-URL flow to a drag-and-drop is a follow-up. This keeps the
 *    auth/onboarding round end-to-end testable without a media stack.
 */
export function AgencyDocumentsPanel() {
  const { data: docs, isLoading } = useMyAgencyDocumentsQuery();

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  const byType = new Map<AgencyDocumentType, AgencyDocument>();
  (docs ?? []).forEach((d) => byType.set(d.type, d));
  const extraDocs = (docs ?? []).filter(
    (d) => !REQUIRED_DOCUMENT_TYPES.includes(d.type),
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-(--color-muted-foreground)">
        Upload these documents to get verified. Once all three are approved, your agency is
        auto-promoted to <strong>VERIFIED</strong>.
      </p>

      {REQUIRED_DOCUMENT_TYPES.map((type) => (
        <DocumentRow key={type} type={type} doc={byType.get(type)} />
      ))}

      {extraDocs.length > 0 && (
        <>
          <h3 className="pt-2 text-sm font-semibold text-(--color-muted-foreground)">
            Optional documents
          </h3>
          {extraDocs.map((doc) => (
            <DocumentRow key={doc.id} type={doc.type} doc={doc} />
          ))}
        </>
      )}
    </div>
  );
}

function DocumentRow({ type, doc }: { type: AgencyDocumentType; doc?: AgencyDocument }) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const [fileUrl, setFileUrl] = useState(doc?.fileUrl ?? '');
  const [upload, { isLoading }] = useUploadAgencyDocumentMutation();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileUrl) return;
    try {
      await upload({ type, fileUrl }).unwrap();
      toast(dispatch, {
        title: doc ? 'Document re-submitted for review.' : 'Document uploaded.',
        variant: 'success',
      });
      setOpen(false);
    } catch (err) {
      toastError(dispatch, err, 'Could not upload document.');
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-medium">{DOCUMENT_TYPE_LABELS[type]}</p>
            {doc ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-(--color-muted-foreground)">
                <DocumentStatusBadge status={doc.status} />
                {doc.reviewerNotes && (
                  <span className="italic">Reviewer: {doc.reviewerNotes}</span>
                )}
              </div>
            ) : (
              <p className="text-xs text-(--color-muted-foreground)">Not uploaded yet</p>
            )}
          </div>
          <Button size="sm" variant="outline" onClick={() => setOpen((s) => !s)}>
            <Upload className="h-3 w-3" />
            {doc ? 'Re-upload' : 'Upload'}
          </Button>
        </div>

        {open && (
          <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t pt-4">
            <div>
              <Label htmlFor={`url-${type}`}>Permanent file URL</Label>
              <Input
                id={`url-${type}`}
                placeholder="https://cdn.example.com/uploads/..."
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
              />
              <p className="mt-1 text-xs text-(--color-muted-foreground)">
                Use the URL returned by <code>POST /upload/commit</code>.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isLoading || !fileUrl}>
                {isLoading ? 'Uploading…' : 'Submit for review'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
