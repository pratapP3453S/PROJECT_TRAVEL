import { Booking, BookingStatus } from '@prisma/client';

/**
 * booking.interface — wire shapes returned by the Booking module.
 *
 * The Prisma `Booking` row carries Decimal columns and metadata that should
 * be normalised before reaching the wire. The mapper below is the single
 * source of truth — never serialise the Prisma row directly.
 */

export interface PackageMini {
  id: string;
  title: string;
  slug: string;
  images: string[];
}

export interface TravelerMini {
  id: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
}

export interface PublicBooking {
  id: string;
  packageId: string;
  travelerId: string;
  reference: string;
  status: BookingStatus;
  travelDate: Date;
  groupSize: number;
  /** Decimal serialised as string to preserve precision. */
  totalAmount: string;
  currency: string;
  customizations: Record<string, unknown> | null;
  notes: string | null;
  createdAt: Date;
  package?: PackageMini;
  traveler?: TravelerMini;
}

export type BookingWithRelations = Booking & { package?: PackageMini; traveler?: TravelerMini };

export function toPublicBooking(b: BookingWithRelations): PublicBooking {
  return {
    id: b.id,
    packageId: b.packageId,
    travelerId: b.travelerId,
    reference: b.reference,
    status: b.status,
    travelDate: b.travelDate,
    groupSize: b.groupSize,
    totalAmount: b.totalAmount.toString(),
    currency: b.currency,
    customizations: (b.customizations as Record<string, unknown> | null) ?? null,
    notes: b.notes,
    createdAt: b.createdAt,
    package: b.package,
    traveler: b.traveler,
  };
}
