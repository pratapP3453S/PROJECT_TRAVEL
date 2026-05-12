'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AuthGate } from '@/components/layout/AuthGate';
import { Container } from '@/components/layout/Container';
import { RoleGate } from '@/components/layout/RoleGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreatePackageMutation } from '@/features/packages/packages.api';

const schema = z.object({
  title: z.string().min(3).max(160),
  slug: z
    .string()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Lower-case, digits, hyphens only.'),
  summary: z.string().max(280).optional(),
  description: z.string().min(20),
  price: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1).max(60),
  destinations: z.string().min(1, 'Comma-separated list.'),
  inclusions: z.string().optional(),
  exclusions: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
});
type FormValues = z.infer<typeof schema>;

function CreateForm() {
  const router = useRouter();
  const [createPackage, { isLoading, error }] = useCreatePackageMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { status: 'DRAFT' } });

  const onSubmit = handleSubmit(async (values) => {
    const split = (s?: string) =>
      s?.split(',').map((x) => x.trim()).filter(Boolean) ?? [];
    try {
      const created = await createPackage({
        title: values.title,
        slug: values.slug,
        summary: values.summary,
        description: values.description,
        price: values.price,
        durationDays: values.durationDays,
        destinations: split(values.destinations),
        inclusions: split(values.inclusions),
        exclusions: split(values.exclusions),
        status: values.status,
      }).unwrap();
      router.replace(`/packages/${created.slug}`);
    } catch {
      /* surfaced via error */
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="title">Title</Label>
        <Input id="title" {...register('title')} />
        {errors.title && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.title.message}</p>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor="slug">URL slug</Label>
          <Input id="slug" placeholder="goa-3d-2n" {...register('slug')} />
          {errors.slug && (
            <p className="mt-1 text-xs text-(--color-destructive)">{errors.slug.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            {...register('status')}
            className="flex h-10 w-full rounded-[var(--radius)] border border-(--color-input) bg-(--color-background) px-3 text-sm"
          >
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
          </select>
        </div>
      </div>
      <div>
        <Label htmlFor="summary">Summary (1 line)</Label>
        <Input id="summary" {...register('summary')} />
      </div>
      <div>
        <Label htmlFor="description">Full description</Label>
        <Textarea id="description" rows={6} {...register('description')} />
        {errors.description && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.description.message}</p>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor="price">Price (₹ per person)</Label>
          <Input id="price" type="number" {...register('price')} />
        </div>
        <div>
          <Label htmlFor="durationDays">Duration (days)</Label>
          <Input id="durationDays" type="number" {...register('durationDays')} />
        </div>
      </div>
      <div>
        <Label htmlFor="destinations">Destinations (comma-separated)</Label>
        <Input id="destinations" placeholder="Goa, Lonavala" {...register('destinations')} />
        {errors.destinations && (
          <p className="mt-1 text-xs text-(--color-destructive)">{errors.destinations.message}</p>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor="inclusions">Inclusions (comma-separated)</Label>
          <Textarea id="inclusions" rows={3} {...register('inclusions')} />
        </div>
        <div>
          <Label htmlFor="exclusions">Exclusions (comma-separated)</Label>
          <Textarea id="exclusions" rows={3} {...register('exclusions')} />
        </div>
      </div>
      {error && (
        <p className="text-sm text-(--color-destructive)">
          {(error as { message?: string }).message ?? 'Could not create package.'}
        </p>
      )}
      <Button type="submit" disabled={isLoading}>
        {isLoading ? 'Creating…' : 'Create package'}
      </Button>
    </form>
  );
}

export default function NewPackagePage() {
  return (
    <AuthGate>
      <RoleGate roles={['AGENCY']}>
        <Container className="max-w-3xl">
          <Card>
            <CardHeader>
              <CardTitle>New tourism package</CardTitle>
            </CardHeader>
            <CardContent>
              <CreateForm />
            </CardContent>
          </Card>
        </Container>
      </RoleGate>
    </AuthGate>
  );
}
