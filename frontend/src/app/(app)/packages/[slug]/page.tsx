'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Calendar, MapPin, Sparkles, Star, Users } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatINR } from '@/lib/utils';
import { usePackageBySlugQuery } from '@/features/packages/packages.api';
import { useCreateBookingMutation } from '@/features/bookings/bookings.api';
import { useAppSelector } from '@/store/hooks';

export default function PackageDetailPage() {
  const slug = (useParams<{ slug: string }>()?.slug ?? '') as string;
  const { data: pkg, isLoading, isError } = usePackageBySlugQuery(slug, { skip: !slug });
  const me = useAppSelector((s) => s.auth.user);
  const router = useRouter();

  const [travelDate, setTravelDate] = useState('');
  const [groupSize, setGroupSize] = useState(2);
  const [notes, setNotes] = useState('');
  const [book, { isLoading: booking, error: bookError }] = useCreateBookingMutation();

  const onBook = async () => {
    if (!me) {
      router.push(`/login?next=/packages/${slug}`);
      return;
    }
    if (!pkg || !travelDate) return;
    try {
      const created = await book({
        packageId: pkg.id,
        travelDate,
        groupSize,
        notes: notes || undefined,
      }).unwrap();
      router.push(`/bookings?ref=${created.reference}`);
    } catch {
      /* surfaced via bookError */
    }
  };

  if (isLoading) {
    return (
      <Container>
        <Skeleton className="h-72 w-full" />
        <Skeleton className="mt-4 h-8 w-2/3" />
        <Skeleton className="mt-2 h-4 w-1/3" />
      </Container>
    );
  }

  if (isError || !pkg) {
    return (
      <Container>
        <p className="text-(--color-destructive)">Package not found.</p>
      </Container>
    );
  }

  return (
    <Container>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {pkg.images?.[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pkg.images[0]}
              alt={pkg.title}
              className="aspect-video w-full rounded-lg object-cover"
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{pkg.durationDays} days</Badge>
            {pkg.destinations.map((d) => (
              <Badge key={d} variant="outline">
                <MapPin className="mr-1 h-3 w-3" />
                {d}
              </Badge>
            ))}
            {pkg.ratingCount > 0 && (
              <Badge variant="outline">
                <Star className="mr-1 h-3 w-3 fill-amber-400 text-amber-400" />
                {pkg.ratingAverage.toFixed(1)} ({pkg.ratingCount})
              </Badge>
            )}
          </div>

          <div>
            <h1 className="text-3xl font-bold tracking-tight">{pkg.title}</h1>
            {pkg.summary && <p className="mt-1 text-(--color-muted-foreground)">{pkg.summary}</p>}
          </div>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="font-semibold">About this trip</h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{pkg.description}</p>
            </CardContent>
          </Card>

          {pkg.inclusions?.length > 0 && (
            <Card>
              <CardContent className="space-y-2 p-5">
                <h2 className="font-semibold">What’s included</h2>
                <ul className="grid gap-1 text-sm md:grid-cols-2">
                  {pkg.inclusions.map((i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-(--color-primary)" />
                      {i}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {pkg.exclusions?.length > 0 && (
            <Card>
              <CardContent className="space-y-2 p-5">
                <h2 className="font-semibold">Not included</h2>
                <ul className="grid gap-1 text-sm text-(--color-muted-foreground) md:grid-cols-2">
                  {pkg.exclusions.map((i) => (
                    <li key={i}>• {i}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div>
                <p className="text-xs uppercase tracking-wide text-(--color-muted-foreground)">
                  Starting from
                </p>
                <p className="text-3xl font-bold text-(--color-primary)">{formatINR(pkg.price)}</p>
                <p className="text-xs text-(--color-muted-foreground)">per person</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="date">Travel date</Label>
                <Input
                  id="date"
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="size">
                  <Users className="mr-1 inline h-3 w-3" /> Group size
                </Label>
                <Input
                  id="size"
                  type="number"
                  min={1}
                  max={pkg.maxGroupSize}
                  value={groupSize}
                  onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value)))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Customizations / notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Hotel tier, opt-outs, add-ons…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span>Estimated total</span>
                <strong>{formatINR(Number(pkg.price) * groupSize)}</strong>
              </div>

              <Button className="w-full" onClick={onBook} disabled={booking || !travelDate}>
                <Calendar className="h-4 w-4" />
                {booking ? 'Submitting…' : 'Request booking'}
              </Button>
              {bookError && (
                <p className="text-xs text-(--color-destructive)">
                  {(bookError as { message?: string }).message ?? 'Could not place booking.'}
                </p>
              )}
            </CardContent>
          </Card>

          {pkg.agency && (
            <Card>
              <CardContent className="space-y-1 p-5 text-sm">
                <p className="text-xs uppercase tracking-wide text-(--color-muted-foreground)">
                  Operated by
                </p>
                <p className="font-semibold">{pkg.agency.name}</p>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </Container>
  );
}
