'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { useForgotPasswordMutation } from '../auth.api';
import { forgotPasswordSchema, type ForgotPasswordValues } from '../schemas';

export function ForgotPasswordForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await forgotPassword(values).unwrap();
      // Backend always returns 200 (probe-resistance). Redirect anyway so
      // the UX is the same regardless of whether the email exists.
      toast(dispatch, {
        title: 'Reset code sent.',
        description: 'If that email is on file, a code is on its way.',
        variant: 'success',
      });
      router.push(`/reset-password?email=${encodeURIComponent(values.email)}`);
    } catch (err) {
      toastError(dispatch, err, 'Could not request reset code.');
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
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Sending…' : 'Send reset code'}
      </Button>
    </form>
  );
}
