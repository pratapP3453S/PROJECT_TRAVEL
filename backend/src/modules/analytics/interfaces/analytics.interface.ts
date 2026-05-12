// ── Wire shapes returned by the analytics API ──────────────────────────────

export interface DateRange {
  from: Date;
  to: Date;
}

export interface EarningsBreakdown {
  total: number;
  subscriptionCharges: number;
  bookingPayouts: number;
  platformFees: number;
  currency: string;
}

export interface BookingTrend {
  date: string;        // ISO date string (YYYY-MM-DD)
  count: number;
  revenue: number;
}

export interface PackagePerformance {
  packageId: string;
  title: string;
  totalBookings: number;
  totalRevenue: number;
  avgRating: number | null;
  reviewCount: number;
}

export interface AgencyAnalyticsSummary {
  agencyId: string;
  period: DateRange;
  earnings: EarningsBreakdown;
  bookingTrends: BookingTrend[];
  topPackages: PackagePerformance[];
  totalPackages: number;
  publishedPackages: number;
}

export interface PlatformAnalyticsSummary {
  period: DateRange;
  totalRevenue: number;
  platformFees: number;
  totalBookings: number;
  confirmedBookings: number;
  activeAgencies: number;
  totalTravelers: number;
  bookingTrends: BookingTrend[];
  topAgencies: { agencyId: string; name: string; revenue: number }[];
}

export interface AnalyticsSnapshotPayload {
  earnings?: EarningsBreakdown;
  bookings?: { total: number; confirmed: number };
  packages?: { total: number; published: number };
  bookingTrends?: BookingTrend[];
}
