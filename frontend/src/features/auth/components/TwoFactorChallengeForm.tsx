'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { useVerifyTwoFactorLoginMutation } from '../auth.api';
import { authActions } from '../auth.slice';
import { otpSchema, type OtpValues } from '../schemas';
import { OtpField } from './OtpField';

/**
 * TwoFactorChallengeForm — handles `/login/2fa`.
 *
 * Reads the pending challenge (email + ttl) from the auth slice. If there is
 * no pending challenge, redirects back to `/login` so a user landing here
 * directly does not see an empty form.
 */
export function TwoFactorChallengeForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const challenge = useAppSelector((s) => s.auth.pendingTwoFactor);
  const [verify, { isLoading, error }] = useVerifyTwoFactorLoginMutation();

  useEffect(() => {
    if (!challenge) router.replace('/login');
  }, [challenge, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { email: challenge?.email ?? '', code: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await verify(values).unwrap();
      toast(dispatch, { title: 'Signed in.', variant: 'success' });
      router.replace('/feed');
    } catch (err) {
      toastError(dispatch, err, 'Verification failed.');
    }
  });

  if (!challenge) return null;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-(--color-muted-foreground)">
        We sent a code to <strong>{challenge.email}</strong>. Enter it to finish signing in.
        It expires in {challenge.ttlMinutes} minutes.
      </p>
      <input type="hidden" {...register('email')} />
      <div>
        <Label htmlFor="code">6-digit code</Label>
        <OtpField id="code" {...register('code')} autoFocus />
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
        {isLoading ? 'Verifying…' : 'Continue'}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        onClick={() => {
          dispatch(authActions.twoFactorChallengeCleared());
          router.replace('/login');
        }}
      >
        Back to sign-in
      </Button>
    </form>
  );
}

