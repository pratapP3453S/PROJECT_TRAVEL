import { Prisma } from '@prisma/client';

export interface PricingContext {
  /** Decimal price per "unit" as defined by the package row. */
  unitPrice: Prisma.Decimal;
  /** Number of travelers. */
  groupSize: number;
  /** Optional travel date for season-aware pricing strategies. */
  travelDate?: Date;
  /** Customizations bag the booking carries — opaque to default policy. */
  customizations?: Record<string, unknown> | null;
}

/**
 * IPricingPolicy — computes the booking total from the package price.
 *
 * Why a strategy?
 *  Today: per-head multiplier (price * groupSize). Tomorrow:
 *   • Tiered pricing (e.g. discount above N pax)
 *   • Seasonal multipliers (peak-season uplift)
 *   • Promo codes / coupons
 *   • Customization-driven add-ons
 *
 *  Concentrating the math in a strategy means BookingService never has to
 *  change to support new pricing models — only the wiring picks a different
 *  policy class.
 */
export interface IPricingPolicy {
  computeTotal(ctx: PricingContext): Prisma.Decimal;
}
