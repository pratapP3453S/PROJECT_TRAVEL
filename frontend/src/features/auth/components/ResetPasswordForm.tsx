'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { useResetPasswordMutation } from '../auth.api';
import { resetPasswordSchema, type ResetPasswordValues } from '../schemas';
import { OtpField } from './OtpField';

export function ResetPasswordForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const dispatch = useAppDispatch();
  const initialEmail = sp.get('email') ?? '';

  const [resetPassword, { isLoading, error }] = useResetPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: initialEmail, code: '', newPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await resetPassword(values).unwrap();
      toast(dispatch, { title: 'Password updated. Please sign in.', variant: 'success' });
      router.replace('/login');
    } catch (err) {
      toastError(dispatch, err, 'Reset failed.');
    }
  });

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
        <Label htmlFor="code">6-digit code (from email)</Label>
        <OtpField id="code" {...register('code')} />
        {errors.code && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.code.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor="newPassword">New password</Label>
        <Input
          id="newPassword"
          type="password"
          autoComplete="new-password"
          {...register('newPassword')}
        />
        {errors.newPassword && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.newPassword.message}</p>
        )}
      </div>
      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Reset failed.'}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Updating…' : 'Update password'}
      </Button>
    </form>
  );
}
