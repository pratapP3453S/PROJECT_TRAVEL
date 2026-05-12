import { cn } from '@/lib/utils';

/** Base skeleton block — shimmer wave via CSS animation defined in globals.css */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-shimmer rounded-lg bg-(--color-muted)', className)}
      aria-hidden="true"
      {...props}
    />
  );
}

/** Circle avatar skeleton */
export function SkeletonAvatar({ className }: { className?: string }) {
  return <Skeleton className={cn('h-10 w-10 rounded-full', className)} />;
}

/** Single text line */
export function SkeletonLine({ className }: { className?: string }) {
  return <Skeleton className={cn('h-3.5 rounded-full', className)} />;
}

/** Card-shaped skeleton with configurable height */
export function SkeletonCard({ className }: { className?: string }) {
  return <Skeleton className={cn('h-32 w-full rounded-2xl', className)} />;
}

/** Post card skeleton — matches PostCard layout exactly */
export function PostCardSkeleton() {
  return (
    <div
      className="rounded-2xl border border-(--color-border) bg-(--color-card) p-4 space-y-3"
      aria-hidden="true"
    >
      {/* Header row */}
      <div className="flex items-center gap-3">
        <SkeletonAvatar />
        <div className="flex-1 space-y-1.5">
          <SkeletonLine className="w-1/3" />
          <SkeletonLine className="w-1/5 h-3" />
        </div>
      </div>
      {/* Body */}
      <div className="space-y-2">
        <SkeletonLine className="w-full" />
        <SkeletonLine className="w-[85%]" />
        <SkeletonLine className="w-[60%]" />
      </div>
      {/* Image placeholder (sometimes) */}
      <Skeleton className="h-40 w-full rounded-xl" />
      {/* Footer */}
      <div className="flex gap-3 pt-1">
        <Skeleton className="h-7 w-14 rounded-lg" />
        <Skeleton className="h-7 w-14 rounded-lg" />
      </div>
    </div>
  );
}

/** Package card skeleton */
export function PackageCardSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card)"
      aria-hidden="true"
    >
      <Skeleton className="h-44 w-full rounded-none" />
      <div className="p-4 space-y-2.5">
        <SkeletonLine className="w-3/4 h-4" />
        <SkeletonLine className="w-1/2" />
        <div className="flex items-center justify-between pt-1">
          <SkeletonLine className="w-1/4 h-4" />
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

/** Booking item skeleton */
export function BookingItemSkeleton() {
  return (
    <div
      className="flex items-center gap-4 rounded-2xl border border-(--color-border) bg-(--color-card) p-4"
      aria-hidden="true"
    >
      <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
      <div className="flex-1 space-y-2">
        <SkeletonLine className="w-2/3 h-4" />
        <SkeletonLine className="w-1/2" />
      </div>
      <Skeleton className="h-8 w-16 rounded-lg shrink-0" />
    </div>
  );
}

/** Stat card skeleton (admin/analytics dashboards) */
export function StatCardSkeleton() {
  return (
    <div
      className="rounded-2xl border border-(--color-border) bg-(--color-card) p-5 space-y-3"
      aria-hidden="true"
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-4 rounded" />
        <SkeletonLine className="w-16" />
      </div>
      <SkeletonLine className="w-1/2 h-7" />
      <SkeletonLine className="w-2/3" />
    </div>
  );
}

/** Feed page skeleton */
export function FeedSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading feed…" aria-busy="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <PostCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Packages grid skeleton */
export function PackagesGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Loading packages…"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <PackageCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Dashboard stats skeleton */
export function DashboardStatsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Profile page skeleton */
export function ProfileSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      {/* Profile header */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-(--color-border) bg-(--color-card) p-6 sm:flex-row sm:items-start">
        <SkeletonAvatar className="h-20 w-20" />
        <div className="flex-1 space-y-2 text-center sm:text-left">
          <SkeletonLine className="mx-auto w-40 h-5 sm:mx-0" />
          <SkeletonLine className="mx-auto w-24 sm:mx-0" />
          <SkeletonLine className="mx-auto w-56 sm:mx-0" />
        </div>
        <Skeleton className="h-9 w-24 rounded-lg" />
      </div>
      {/* Posts */}
      <div className="space-y-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <PostCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
