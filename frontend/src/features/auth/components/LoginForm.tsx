'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import { isTwoFactorChallenge, useLoginMutation } from '../auth.api';
import { loginSchema, type LoginValues } from '../schemas';

export function LoginForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const next = useSearchParams().get('next') ?? '/feed';
  const [login, { isLoading, error }] = useLoginMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await login(values).unwrap();
      // Branch on the result shape: 2FA-required vs done.
      if (isTwoFactorChallenge(result)) {
        toast(dispatch, {
          title: 'Verification required.',
          description: 'Check your email for a 6-digit code.',
        });
        router.replace('/login/2fa');
        return;
      }
      toast(dispatch, { title: 'Signed in.', variant: 'success' });
      router.replace(next);
    } catch (err) {
      toastError(dispatch, err, 'Sign-in failed.');
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register('email')} />
        {errors.email && (
          <p className="text-xs text-(--color-destructive)">{errors.email.message}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs text-(--color-primary) hover:underline"
          >
            Forgot?
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          {...register('password')}
        />
        {errors.password && (
          <p className="text-xs text-(--color-destructive)">{errors.password.message}</p>
        )}
      </div>
      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Sign-in failed.'}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
