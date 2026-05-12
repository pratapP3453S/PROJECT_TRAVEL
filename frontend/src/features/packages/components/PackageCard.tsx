import Link from 'next/link';
import { Calendar, MapPin, Star, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { formatINR } from '@/lib/utils';
import type { Package } from '../types';

export function PackageCard({ pkg }: { pkg: Package }) {
  return (
    <Link
      href={`/packages/${pkg.slug}`}
      className="group block overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card) transition-all hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] active:shadow-md press-scale"
      aria-label={`View ${pkg.title}`}
    >
      {/* Image */}
      <div className="relative overflow-hidden bg-(--color-muted)" style={{ aspectRatio: '4/3' }}>
        {pkg.images?.[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pkg.images[0]}
            alt={pkg.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <MapPin className="h-10 w-10 text-(--color-muted-foreground) opacity-30" />
          </div>
        )}

        {/* Gradient overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

        {/* Duration badge */}
        <Badge
          className="absolute left-3 top-3 bg-black/60 text-white backdrop-blur-sm border-0 font-semibold"
          variant="secondary"
        >
          {pkg.durationDays}D
        </Badge>

        {/* Rating overlay */}
        {pkg.ratingCount > 0 && (
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {pkg.ratingAverage.toFixed(1)}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="space-y-2.5 p-4">
        <h3 className="line-clamp-2 font-semibold leading-snug text-(--color-foreground) group-hover:text-(--color-primary) transition-colors">
          {pkg.title}
        </h3>

        {pkg.destinations.length > 0 && (
          <div className="flex items-center gap-1 text-xs text-(--color-muted-foreground)">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="line-clamp-1">{pkg.destinations.slice(0, 3).join(' · ')}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--color-muted-foreground)">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {pkg.durationDays} days
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" />
            up to {pkg.maxGroupSize}
          </span>
        </div>

        <div className="flex items-end justify-between border-t border-(--color-border) pt-2.5">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-(--color-muted-foreground)">
              from
            </p>
            <p className="text-lg font-bold text-(--color-primary)">{formatINR(pkg.price)}</p>
          </div>
          <span className="rounded-lg bg-(--color-primary) px-3 py-1.5 text-xs font-semibold text-(--color-primary-foreground) transition-opacity group-hover:opacity-90">
            View →
          </span>
        </div>
      </div>
    </Link>
  );
}
