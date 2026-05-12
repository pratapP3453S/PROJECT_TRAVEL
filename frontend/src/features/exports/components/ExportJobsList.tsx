'use client';

import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useGetMyExportJobsQuery } from '../exports.api';
import {
  DOCUMENT_TYPE_LABELS,
  ExportJobStatus,
  FORMAT_LABELS,
  STATUS_LABELS,
} from '../types';
import { timeAgo } from '@/lib/utils';

const STATUS_ICON: Record<ExportJobStatus, React.ReactNode> = {
  QUEUED: <Clock className="h-4 w-4 text-(--color-muted-foreground)" />,
  PROCESSING: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
  COMPLETED: <CheckCircle2 className="h-4 w-4 text-green-500" />,
  FAILED: <XCircle className="h-4 w-4 text-(--color-destructive)" />,
};

const STATUS_VARIANT: Record<ExportJobStatus, 'default' | 'secondary' | 'destructive'> = {
  QUEUED: 'secondary',
  PROCESSING: 'secondary',
  COMPLETED: 'default',
  FAILED: 'destructive',
};

export function ExportJobsList() {
  const { data: jobs, isLoading } = useGetMyExportJobsQuery();

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!jobs || jobs.length === 0) {
    return (
      <p className="text-sm text-(--color-muted-foreground)">
        No exports yet. Use the Export buttons above to generate a file.
      </p>
    );
  }

  return (
    <div className="divide-y divide-(--color-border) rounded-lg border border-(--color-border)">
      {jobs.map((job) => (
        <div key={job.id} className="flex items-center gap-4 p-4">
          <div className="shrink-0">{STATUS_ICON[job.status]}</div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm truncate">
                {DOCUMENT_TYPE_LABELS[job.type]}
              </span>
              <span className="text-xs text-(--color-muted-foreground)">
                {FORMAT_LABELS[job.format]}
              </span>
            </div>
            <div className="text-xs text-(--color-muted-foreground) mt-0.5">
              Requested {timeAgo(job.createdAt)}
              {job.completedAt && ` · completed ${timeAgo(job.completedAt)}`}
            </div>
            {job.errorMessage && (
              <div className="text-xs text-(--color-destructive) mt-0.5 truncate">
                {job.errorMessage}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant={STATUS_VARIANT[job.status]}>{STATUS_LABELS[job.status]}</Badge>
          </div>
        </div>
      ))}
    </div>
  );
}
