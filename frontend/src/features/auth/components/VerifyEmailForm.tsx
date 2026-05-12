'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  useResendVerificationMutation,
  useVerifyEmailMutation,
} from '../auth.api';
import { otpSchema, type OtpValues } from '../schemas';
import { OtpField } from './OtpField';

/**
 * VerifyEmailForm — landing form for `/verify-email`.
 * Pre-fills `email` from `?email=` if present so the registration redirect
 * is one-click-to-paste-the-code.
 */
export function VerifyEmailForm({ defaultEmail }: { defaultEmail?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useAppDispatch();
  const initialEmail = defaultEmail ?? sp.get('email') ?? '';

  const [verifyEmail, { isLoading, error }] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: resending }] = useResendVerificationMutation();
  const [resendCooldown, setResendCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { email: initialEmail, code: '' },
  });

  // Tick down the resend cooldown so the button can re-enable.
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await verifyEmail(values).unwrap();
      toast(dispatch, { title: 'Email verified.', variant: 'success' });
      router.replace('/feed');
    } catch (err) {
      toastError(dispatch, err, 'Could not verify code.');
    }
  });

  const onResend = async () => {
    try {
      const res = await resendVerification({ email: initialEmail || '' }).unwrap();
      toast(dispatch, {
        title: 'Verification code sent.',
        description: `Valid for ${res.ttlMinutes} minutes.`,
        variant: 'success',
      });
      setResendCooldown(60);
    } catch (err) {
      toastError(dispatch, err, 'Could not resend code.');
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register('email')} />
        {errors.email && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.email.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor="code">6-digit code</Label>
        <OtpField id="code" {...register('code')} />
        {errors.code && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.code.message}</p>
        )}
      </div>
      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Verification failed.'}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Verifying…' : 'Verify email'}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        disabled={resending || resendCooldown > 0}
        onClick={onResend}
      >
        {resendCooldown > 0
          ? `Resend in ${resendCooldown}s`
          : resending
            ? 'Sending…'
            : 'Resend code'}
      </Button>
    </form>
  );
}
