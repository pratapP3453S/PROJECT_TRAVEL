'use client';

import { useState } from 'react';
import { Shield, ShieldOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAppDispatch } from '@/store/hooks';
import { toast, toastError } from '@/lib/toast';
import {
  useDisableTwoFactorMutation,
  useEnableTwoFactorMutation,
} from '@/features/auth/auth.api';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { disable2faSchema, type Disable2faValues } from '@/features/auth/schemas';

function SecurityPanel() {
  const { user, isLoading } = useCurrentUser();
  const dispatch = useAppDispatch();
  const [enable, { isLoading: enabling }] = useEnableTwoFactorMutation();
  const [disable, { isLoading: disabling }] = useDisableTwoFactorMutation();
  const [showDisable, setShowDisable] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<Disable2faValues>({ resolver: zodResolver(disable2faSchema) });

  if (isLoading || !user) return <Skeleton className="h-40 w-full" />;

  const onEnable = async () => {
    try {
      await enable().unwrap();
      toast(dispatch, {
        title: 'Two-factor authentication enabled.',
        description: 'You’ll be asked for an emailed code on your next sign-in.',
        variant: 'success',
      });
    } catch (err) {
      toastError(dispatch, err);
    }
  };

  const onDisable = handleSubmit(async (values) => {
    try {
      await disable(values).unwrap();
      toast(dispatch, { title: '2FA disabled.', variant: 'success' });
      setShowDisable(false);
      reset();
    } catch (err) {
      toastError(dispatch, err);
    }
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {user.twoFactorEnabled ? (
            <Shield className="h-5 w-5 text-emerald-500" />
          ) : (
            <ShieldOff className="h-5 w-5 text-(--color-muted-foreground)" />
          )}
          Two-factor authentication
        </CardTitle>
        <CardDescription>
          When enabled, you’ll be asked for a 6-digit code (sent to your email) every time you
          sign in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {user.twoFactorEnabled ? (
          showDisable ? (
            <form onSubmit={onDisable} className="space-y-3">
              <p className="text-sm text-(--color-muted-foreground)">
                Confirm with your current password to disable 2FA.
              </p>
              <div>
                <Label htmlFor="password">Current password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-(--color-destructive)">
                    {errors.password.message}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowDisable(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={disabling}>
                  {disabling ? 'Disabling…' : 'Disable 2FA'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-emerald-600">2FA is currently enabled.</p>
              <Button variant="outline" onClick={() => setShowDisable(true)}>
                Disable…
              </Button>
            </div>
          )
        ) : (
          <Button onClick={onEnable} disabled={enabling}>
            {enabling ? 'Enabling…' : 'Enable 2FA'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export default function SecuritySettingsPage() {
  return (
    <AuthGate>
      <Container className="max-w-2xl">
        <h1 className="mb-6 text-3xl font-bold tracking-tight">Security</h1>
        <SecurityPanel />
      </Container>
    </AuthGate>
  );
}
