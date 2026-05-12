'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateAgencyMutation } from '@/features/agency/agency.api';

const schema = z.object({
  name: z.string().min(2).max(120),
  slug: z
    .string()
    .min(3)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Lower-case, digits, hyphens only.'),
  description: z.string().max(2000).optional(),
  contactEmail: z.string().email(),
  contactPhone: z.string().min(6),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  website: z.string().url().optional().or(z.literal('')),
});

type FormValues = z.infer<typeof schema>;

function OnboardingForm() {
  const router = useRouter();
  const [createAgency, { isLoading, error }] = useCreateAgencyMutation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createAgency({ ...values, website: values.website || undefined }).unwrap();
      // Right after onboarding, push the owner straight into document upload
      // so verification kicks off without an extra click.
      router.replace('/agency/documents');
    } catch {
      /* surfaced via error */
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Agency name</Label>
        <Input id="name" {...register('name')} />
        {errors.name && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.name.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor="slug">URL slug</Label>
        <Input id="slug" placeholder="himalayan-trails" {...register('slug')} />
        {errors.slug && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.slug.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor="description">About your agency</Label>
        <Textarea id="description" {...register('description')} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor="contactEmail">Contact email</Label>
          <Input id="contactEmail" type="email" {...register('contactEmail')} />
          {errors.contactEmail && (
            <p className="mt-1 text-xs text-(--color-destructive)">
              {errors.contactEmail.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="contactPhone">Contact phone</Label>
          <Input id="contactPhone" {...register('contactPhone')} />
          {errors.contactPhone && (
            <p className="mt-1 text-xs text-(--color-destructive)">
              {errors.contactPhone.message}
            </p>
          )}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" {...register('city')} />
        </div>
        <div>
          <Label htmlFor="state">State</Label>
          <Input id="state" {...register('state')} />
        </div>
        <div>
          <Label htmlFor="country">Country</Label>
          <Input id="country" defaultValue="India" {...register('country')} />
        </div>
      </div>
      <div>
        <Label htmlFor="website">Website (optional)</Label>
        <Input id="website" {...register('website')} />
      </div>
      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Could not create agency.'}
        </p>
      )}
      <Button type="submit" disabled={isLoading}>
        {isLoading ? 'Submitting…' : 'Create agency'}
      </Button>
    </form>
  );
}

export default function AgencyOnboardingPage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle>Set up your agency</CardTitle>
              <CardDescription>
                Once submitted, an admin reviews and verifies your profile. You can edit anything
                later.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OnboardingForm />
            </CardContent>
          </Card>
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
