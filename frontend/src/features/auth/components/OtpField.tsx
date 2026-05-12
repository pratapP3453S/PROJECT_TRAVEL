'use client';

import { forwardRef } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * OtpField — numeric-only input tuned for 6-digit codes.
 *
 * Kept as a thin wrapper around `<Input>` so the styling change (centred,
 * tracking-widest, monospace) lives in one place. Uses `inputMode='numeric'`
 * so mobile keyboards open the digit pad; the regex pattern is best-effort
 * client-side guidance — server-side schema is the real validator.
 */
export const OtpField = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <Input
      ref={ref}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="\d*"
      maxLength={8}
      placeholder="••••••"
      className={cn(
        'text-center font-mono text-xl tracking-[0.5em]',
        className,
      )}
      {...props}
    />
  ),
);
OtpField.displayName = 'OtpField';
