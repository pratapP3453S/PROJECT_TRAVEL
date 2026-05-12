'use client';

import { useRef, useState } from 'react';
import { MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PackagesGridSkeleton } from '@/components/ui/skeleton';
import { usePackagesQuery } from '@/features/packages/packages.api';
import { PackageCard } from '@/features/packages/components/PackageCard';

const POPULAR_DESTINATIONS = ['Goa', 'Ladakh', 'Kerala', 'Rajasthan', 'Himachal', 'Uttarakhand'];

export default function PackagesPage() {
  const [search, setSearch] = useState('');
  const [destination, setDestination] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, isError } = usePackagesQuery({
    search: search || undefined,
    destination: destination || undefined,
    page: 1,
    limit: 24,
  });

  const hasFilters = search.length > 0 || destination.length > 0;

  const clearAll = () => {
    setSearch('');
    setDestination('');
    searchRef.current?.focus();
  };

  return (
    <Container>
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Tourism packages</h1>
        <p className="mt-1 text-sm text-(--color-muted-foreground)">
          Curated trips from verified agencies — every package is customizable.
        </p>
      </div>

      {/* Search bar */}
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-muted-foreground)" />
          <Input
            ref={searchRef}
            placeholder="Search packages…"
            className="rounded-xl pl-10 pr-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search packages"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-(--color-muted-foreground) hover:text-(--color-foreground)"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Button
          variant={showFilters ? 'default' : 'outline'}
          size="sm"
          className="h-11 gap-1.5 rounded-xl px-3 sm:hidden"
          onClick={() => setShowFilters((v) => !v)}
          aria-pressed={showFilters}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">Filters</span>
        </Button>
      </div>

      {/* Destination filter — always visible on desktop, toggleable on mobile */}
      <div className={`mb-4 ${showFilters ? 'block' : 'hidden'} sm:block`}>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-muted-foreground)" />
          <Input
            placeholder="Filter by destination (e.g. Goa)"
            className="rounded-xl pl-10"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            aria-label="Filter by destination"
          />
        </div>
      </div>

      {/* Popular destination chips */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1 scrollbar-hidden">
        {POPULAR_DESTINATIONS.map((d) => (
          <button
            key={d}
            onClick={() => setDestination(destination === d ? '' : d)}
            className={[
              'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors press-scale',
              destination === d
                ? 'border-(--color-primary) bg-(--color-primary) text-(--color-primary-foreground)'
                : 'border-(--color-border) bg-(--color-background) text-(--color-foreground) hover:bg-(--color-accent)',
            ].join(' ')}
          >
            {d}
          </button>
        ))}
        {hasFilters && (
          <button
            onClick={clearAll}
            className="shrink-0 rounded-full border border-(--color-destructive)/40 px-3 py-1 text-xs font-medium text-(--color-destructive) hover:bg-(--color-destructive)/10 transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Results */}
      {isLoading ? (
        <PackagesGridSkeleton count={8} />
      ) : isError ? (
        <div className="rounded-2xl border border-(--color-border) p-12 text-center">
          <p className="text-(--color-destructive)">Could not load packages. Please try again.</p>
        </div>
      ) : data && data.items.length > 0 ? (
        <>
          <p className="mb-4 text-xs text-(--color-muted-foreground)">
            {data.meta?.total ?? data.items.length} package{data.items.length !== 1 ? 's' : ''} found
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.items.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-(--color-border) p-12 text-center">
          <Search className="h-10 w-10 text-(--color-muted-foreground) opacity-40" />
          <div>
            <p className="font-semibold">No packages found</p>
            <p className="mt-1 text-sm text-(--color-muted-foreground)">
              Try a different search or clear your filters.
            </p>
          </div>
          {hasFilters && (
            <Button size="sm" variant="outline" onClick={clearAll} className="rounded-xl">
              Clear filters
            </Button>
          )}
        </div>
      )}
    </Container>
  );
}
