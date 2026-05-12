export interface DateRange {
  from: string;
  to: string;
}

export interface EarningsBreakdown {
  total: number;
  subscriptionCharges: number;
  bookingPayouts: number;
  platformFees: number;
  currency: string;
}

export interface BookingTrend {
  date: string;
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

export interface TopAgency {
  agencyId: string;
  name: string;
  revenue: number;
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
  topAgencies: TopAgency[];
}

export interface AnalyticsSnapshot {
  id: string;
  dimension: string;
  entityId: string | null;
  period: string;
  snapshotAt: string;
  payload: Record<string, unknown>;
  createdAt: string;
}
