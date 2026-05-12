import { Injectable } from '@nestjs/common';
import { WalletTransactionCategory, WalletOwnerType, BookingStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { IAnalyticsProvider } from '../interfaces/analytics-provider.interface';
import {
  AgencyAnalyticsSummary,
  BookingTrend,
  DateRange,
  EarningsBreakdown,
  PackagePerformance,
  PlatformAnalyticsSummary,
} from '../interfaces/analytics.interface';

/**
 * PrismaAnalyticsProvider — real-time aggregation via Prisma queries.
 *
 * Suitable for MVP throughput (<50 k rows per table). For higher cardinality,
 * replace with a ClickHouse/BigQuery implementation behind the same interface.
 */
@Injectable()
export class PrismaAnalyticsProvider implements IAnalyticsProvider {
  constructor(private readonly prisma: PrismaService) {}

  async getAgencyAnalytics(agencyId: string, range: DateRange): Promise<AgencyAnalyticsSummary> {
    const [walletTxRows, bookingRows, packageRows] = await Promise.all([
      this.prisma.walletTransaction.findMany({
        where: {
          wallet: { ownerType: WalletOwnerType.AGENCY, ownerId: agencyId },
          createdAt: { gte: range.from, lte: range.to },
        },
        select: { type: true, amount: true, category: true, createdAt: true },
      }),
      this.prisma.booking.findMany({
        where: {
          package: { agencyId },
          createdAt: { gte: range.from, lte: range.to },
        },
        select: {
          status: true,
          totalAmount: true,
          currency: true,
          createdAt: true,
          packageId: true,
        },
      }),
      this.prisma.package.findMany({
        where: { agencyId },
        select: {
          id: true,
          title: true,
          status: true,
          _count: { select: { bookings: true } },
          reviews: { select: { rating: true } },
          bookings: {
            where: { status: BookingStatus.COMPLETED },
            select: { totalAmount: true },
          },
        },
      }),
    ]);

    // ── Earnings breakdown ──────────────────────────────────────────────────
    const earnings: EarningsBreakdown = {
      total: 0,
      subscriptionCharges: 0,
      bookingPayouts: 0,
      platformFees: 0,
      currency: 'INR',
    };
    for (const tx of walletTxRows) {
      if (tx.category === WalletTransactionCategory.BOOKING_PAYOUT) {
        earnings.bookingPayouts += tx.amount;
        earnings.total += tx.amount;
      } else if (tx.category === WalletTransactionCategory.SUBSCRIPTION_CHARGE) {
        earnings.subscriptionCharges += tx.amount;
      }
    }

    // ── Booking trends (group by day) ───────────────────────────────────────
    const trendMap = new Map<string, { count: number; revenue: number }>();
    for (const b of bookingRows) {
      const day = b.createdAt.toISOString().slice(0, 10);
      const entry = trendMap.get(day) ?? { count: 0, revenue: 0 };
      entry.count += 1;
      entry.revenue += b.totalAmount;
      trendMap.set(day, entry);
    }
    const bookingTrends: BookingTrend[] = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v }));

    // ── Package performance ─────────────────────────────────────────────────
    const topPackages: PackagePerformance[] = packageRows
      .map((p: any) => {
        const totalRevenue = p.bookings.reduce((s: any, b: any) => s + b.totalAmount, 0);
        const avgRating =
          p.reviews.length > 0
            ? p.reviews.reduce((s: any, r: any) => s + r.rating, 0) / p.reviews.length
            : null;
        return {
          packageId: p.id,
          title: p.title,
          totalBookings: p._count.bookings,
          totalRevenue,
          avgRating,
          reviewCount: p.reviews.length,
        };
      })
      .sort((a: any, b: any) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10);

    return {
      agencyId,
      period: range,
      earnings,
      bookingTrends,
      topPackages,
      totalPackages: packageRows.length,
      publishedPackages: packageRows.filter((p: any) => p.status === 'PUBLISHED').length,
    };
  }

  async getPlatformAnalytics(range: DateRange): Promise<PlatformAnalyticsSummary> {
    const [bookingRows, agencyRows, travelerCount, platformTxRows] = await Promise.all([
      this.prisma.booking.findMany({
        where: { createdAt: { gte: range.from, lte: range.to } },
        select: {
          status: true,
          totalAmount: true,
          createdAt: true,
          package: { select: { agencyId: true, agency: { select: { name: true } } } },
        },
      }),
      this.prisma.agency.findMany({
        where: { status: 'VERIFIED' },
        select: { id: true, name: true },
      }),
      this.prisma.user.count({ where: { role: 'TRAVELER' } }),
      this.prisma.walletTransaction.findMany({
        where: {
          wallet: { ownerType: WalletOwnerType.PLATFORM },
          category: WalletTransactionCategory.PLATFORM_FEE,
          createdAt: { gte: range.from, lte: range.to },
        },
        select: { amount: true },
      }),
    ]);

    const totalRevenue = bookingRows
      .filter((b: any) => b.status === BookingStatus.COMPLETED)
      .reduce((s: any, b: any) => s + b.totalAmount, 0);

    const platformFees = platformTxRows.reduce((s: any, t: any) => s + t.amount, 0);

    // Booking trends
    const trendMap = new Map<string, { count: number; revenue: number }>();
    for (const b of bookingRows) {
      const day = b.createdAt.toISOString().slice(0, 10);
      const entry = trendMap.get(day) ?? { count: 0, revenue: 0 };
      entry.count += 1;
      entry.revenue += b.totalAmount;
      trendMap.set(day, entry);
    }
    const bookingTrends: BookingTrend[] = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v }));

    // Top agencies by revenue
    const agencyRevMap = new Map<string, { name: string; revenue: number }>();
    for (const b of bookingRows) {
      if (b.status !== BookingStatus.COMPLETED) continue;
      const aid = b.package.agencyId;
      const entry = agencyRevMap.get(aid) ?? { name: b.package.agency?.name ?? aid, revenue: 0 };
      entry.revenue += b.totalAmount;
      agencyRevMap.set(aid, entry);
    }
    const topAgencies = Array.from(agencyRevMap.entries())
      .map(([agencyId, v]: any) => ({ agencyId, ...v }))
      .sort((a: any, b: any) => b.revenue - a.revenue)
      .slice(0, 10);

    return {
      period: range,
      totalRevenue,
      platformFees,
      totalBookings: bookingRows.length,
      confirmedBookings: bookingRows.filter(
        (b: any) => b.status === BookingStatus.CONFIRMED || b.status === BookingStatus.COMPLETED,
      ).length,
      activeAgencies: agencyRows.length,
      totalTravelers: travelerCount,
      bookingTrends,
      topAgencies,
    };
  }
}
