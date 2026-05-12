import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind class merger used by every shadcn-style component. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Formats numbers like 1234 → "₹1,234". Server-safe (uses fixed locale). */
export function formatINR(value: number | string): string {
  const n = typeof value === 'string' ? Number(value) : value;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
}

/** Compact relative-time formatter — "2h ago", "5d ago". */
export function timeAgo(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  const ranges: [number, string][] = [
    [60, 's'],
    [3600, 'm'],
    [86_400, 'h'],
    [2_592_000, 'd'],
    [31_536_000, 'mo'],
    [Infinity, 'y'],
  ];
  let prev = 1;
  for (const [span, label] of ranges) {
    if (seconds < span) {
      const v = Math.floor(seconds / prev);
      return `${v}${label} ago`;
    }
    prev = span;
  }
  return date.toDateString();
}

export function initials(firstName?: string | null, lastName?: string | null): string {
  return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?';
}
