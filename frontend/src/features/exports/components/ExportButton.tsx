'use client';

import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { useRequestExportMutation } from '../exports.api';
import { CreateExportJobPayload, DocumentFormat, DocumentType } from '../types';

interface ExportButtonProps {
  type: DocumentType;
  format?: DocumentFormat;
  filters?: Record<string, unknown>;
  label?: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
}

export function ExportButton({
  type,
  format = 'CSV',
  filters,
  label,
  variant = 'outline',
  size = 'sm',
}: ExportButtonProps) {
  const dispatch = useAppDispatch();
  const [requestExport, { isLoading }] = useRequestExportMutation();

  const handleExport = async () => {
    try {
      await requestExport({ type, format, filters } satisfies CreateExportJobPayload).unwrap();
      toast(dispatch, {
        title: 'Export queued',
        description: 'Your file will be ready in a few moments. Check the Exports page.',
      });
    } catch (err) {
      toastError(dispatch, err, 'Export failed.');
    }
  };

  return (
    <Button variant={variant} size={size} onClick={handleExport} disabled={isLoading}>
      {isLoading ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      {label ?? `Export ${format}`}
    </Button>
  );
}
