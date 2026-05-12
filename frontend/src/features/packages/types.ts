export type PackageStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface AgencyMini {
  id: string;
  name: string;
  slug: string;
  logo?: string | null;
}

export interface Package {
  id: string;
  agencyId: string;
  title: string;
  slug: string;
  summary: string | null;
  description: string;
  price: string; // backend returns Decimal as string
  durationDays: number;
  destinations: string[];
  images: string[];
  itinerary?: unknown;
  inclusions: string[];
  exclusions: string[];
  maxGroupSize: number;
  status: PackageStatus;
  ratingAverage: number;
  ratingCount: number;
  bookingCount: number;
  createdAt: string;
  agency?: AgencyMini;
}

export interface PackageQuery {
  page?: number;
  limit?: number;
  search?: string;
  destination?: string;
  minPrice?: number;
  maxPrice?: number;
  durationDays?: number;
  agencyId?: string;
  status?: PackageStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreatePackageBody {
  title: string;
  slug: string;
  summary?: string;
  description: string;
  price: number;
  durationDays: number;
  destinations: string[];
  images?: string[];
  inclusions?: string[];
  exclusions?: string[];
  maxGroupSize?: number;
  status?: PackageStatus;
}
