'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRegisterMutation } from '../auth.api';

const schema = z.object({
  firstName: z.string().min(2, 'Min 2 characters.').max(50),
  lastName: z.string().min(2, 'Min 2 characters.').max(50),
  email: z.string().email('Enter a valid email.'),
  password: z
    .string()
    .min(8, 'At least 8 characters.')
    .regex(/[a-z]/, 'Must include a lower-case letter.')
    .regex(/[A-Z]/, 'Must include an upper-case letter.')
    .regex(/\d/, 'Must include a number.')
    .regex(/[@$!%*?&]/, 'Must include a special character (@$!%*?&).'),
  phone: z.string().optional(),
  role: z.enum(['TRAVELER', 'AGENCY']).default('TRAVELER'),
});

type FormValues = z.infer<typeof schema>;

export function RegisterForm() {
  const router = useRouter();
  const [registerMutation, { isLoading, error }] = useRegisterMutation();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { role: 'TRAVELER' } });

  const role = watch('role');

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerMutation(values).unwrap();
      // The registration response already issues tokens, but we send the user
      // through email verification first so they don't wander off mid-flow.
      router.replace(`/verify-email?email=${encodeURIComponent(values.email)}`);
    } catch {
      /* surfaced via `error` */
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" {...register('firstName')} />
          {errors.firstName && (
            <p className="mt-1 text-xs text-(--color-destructive)">{errors.firstName.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" {...register('lastName')} />
          {errors.lastName && (
            <p className="mt-1 text-xs text-(--color-destructive)">{errors.lastName.message}</p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register('email')} />
        {errors.email && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.email.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="phone">Phone (optional)</Label>
        <Input id="phone" {...register('phone')} />
      </div>

      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          {...register('password')}
        />
        {errors.password && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.password.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Account type</Label>
        <div className="grid grid-cols-2 gap-2">
          {(['TRAVELER', 'AGENCY'] as const).map((value) => (
            <label
              key={value}
              className={`cursor-pointer rounded-[var(--radius)] border p-3 text-center text-sm font-medium transition ${
                role === value
                  ? 'border-(--color-primary) bg-(--color-primary)/10'
                  : 'border-(--color-border) hover:bg-(--color-accent)'
              }`}
            >
              <input type="radio" value={value} {...register('role')} className="sr-only" />
              {value === 'TRAVELER' ? '🧳 Traveler' : '🏢 Agency'}
            </label>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Sign-up failed.'}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
