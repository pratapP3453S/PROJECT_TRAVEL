import { Package, PackageStatus } from '@prisma/client';

/**
 * package.interface — wire shapes returned by the Package module.
 *
 * The Prisma `Package` row carries internal columns (timestamps, deletedAt)
 * that should not bleed into the API. The mapper below is the single source
 * of truth for the public shape; never expose `Package` directly.
 */

export interface AgencyMini {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
}

export interface PublicPackage {
  id: string;
  agencyId: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string;
  /** Backend stores Decimal — serialised as a string to avoid float precision loss. */
  price: string;
  durationDays: number;
  destinations: string[];
  images: string[];
  itinerary: unknown;
  inclusions: string[];
  exclusions: string[];
  maxGroupSize: number;
  status: PackageStatus;
  ratingAverage: number;
  ratingCount: number;
  bookingCount: number;
  createdAt: Date;
  agency?: AgencyMini;
}

export type PackageWithAgency = Package & { agency?: AgencyMini };

export function toPublicPackage(pkg: PackageWithAgency): PublicPackage {
  return {
    id: pkg.id,
    agencyId: pkg.agencyId,
    title: pkg.title,
    slug: pkg.slug,
    summary: pkg.summary,
    description: pkg.description,
    price: pkg.price.toString(),
    durationDays: pkg.durationDays,
    destinations: pkg.destinations,
    images: pkg.images,
    itinerary: pkg.itinerary,
    inclusions: pkg.inclusions,
    exclusions: pkg.exclusions,
    maxGroupSize: pkg.maxGroupSize,
    status: pkg.status,
    ratingAverage: pkg.ratingAverage,
    ratingCount: pkg.ratingCount,
    bookingCount: pkg.bookingCount,
    createdAt: pkg.createdAt,
    agency: pkg.agency,
  };
}
