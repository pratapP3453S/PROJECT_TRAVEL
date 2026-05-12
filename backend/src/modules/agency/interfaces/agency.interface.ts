import { Agency, AgencyStatus } from '@prisma/client';

/**
 * agency.interface — public domain types returned to clients.
 *
 * `Agency` from Prisma is the persistence shape; `PublicAgency` is the wire
 * shape. Mapping between them lives in AgencyService.toPublic() — never expose
 * the raw Prisma row directly because schema fields can leak (timestamps,
 * audit columns, future internal flags).
 */
export interface PublicAgency {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  coverImage: string | null;
  website: string | null;
  contactEmail: string;
  contactPhone: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  status: AgencyStatus;
  ratingAverage: number;
  ratingCount: number;
  createdAt: Date;
}

/** Convert a Prisma Agency row into the public response shape. */
export function toPublicAgency(agency: Agency): PublicAgency {
  return {
    id: agency.id,
    ownerId: agency.ownerId,
    name: agency.name,
    slug: agency.slug,
    description: agency.description,
    logo: agency.logo,
    coverImage: agency.coverImage,
    website: agency.website,
    contactEmail: agency.contactEmail,
    contactPhone: agency.contactPhone,
    address: agency.address,
    city: agency.city,
    state: agency.state,
    country: agency.country,
    status: agency.status,
    ratingAverage: agency.ratingAverage,
    ratingCount: agency.ratingCount,
    createdAt: agency.createdAt,
  };
}
