import { Injectable } from '@nestjs/common';
import {
  AgencySubscription,
  PackageStatus,
  SubscriptionPlan,
  SubscriptionPlanCode,
  SubscriptionStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';

/**
 * SubscriptionRepository — Prisma data access for plans + agency subscriptions.
 *
 * Keeps the plan / subscription queries that the service uses in one place.
 * The seed script populates the four canonical plans (`STARTER`, `GROWTH`,
 * `PROFESSIONAL`, `ENTERPRISE`); admin tooling can edit them via the
 * generic `update` helper exposed downstream.
 */
@Injectable()
export class SubscriptionRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Plans ─────────────────────────────────────────────────────────────

  publicPlans(): Promise<SubscriptionPlan[]> {
    return this.prisma.subscriptionPlan.findMany({
      where: { isPublic: true, isActive: true },
      orderBy: { price: 'asc' },
    });
  }

  findPlanById(id: string): Promise<SubscriptionPlan | null> {
    return this.prisma.subscriptionPlan.findUnique({ where: { id } });
  }

  findPlanByCode(code: SubscriptionPlanCode): Promise<SubscriptionPlan | null> {
    return this.prisma.subscriptionPlan.findUnique({ where: { code } });
  }

  // ─── Agency subscriptions ──────────────────────────────────────────────

  findActiveForAgency(agencyId: string): Promise<AgencySubscription | null> {
    return this.prisma.agencySubscription.findFirst({
      where: { agencyId, status: SubscriptionStatus.ACTIVE },
      include: { plan: true },
      orderBy: { startedAt: 'desc' },
    });
  }

  findById(id: string): Promise<AgencySubscription | null> {
    return this.prisma.agencySubscription.findUnique({
      where: { id },
      include: { plan: true },
    });
  }

  /**
   * Idempotent activation — used by the post-payment handler. If the agency
   * already has an ACTIVE subscription with the same plan, we extend its
   * `expiresAt`; otherwise we cancel any existing active row and insert a
   * fresh one. The single-active-row invariant is enforced by the unique
   * index on `(agencyId, status)`.
   */
  async activateAfterPayment(
    agencyId: string,
    plan: SubscriptionPlan,
    paymentId: string,
  ): Promise<AgencySubscription> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.agencySubscription.findFirst({
        where: { agencyId, status: SubscriptionStatus.ACTIVE },
      });
      const now = new Date();
      if (existing && existing.planId === plan.id) {
        // Same plan renewal: extend from current expiresAt OR now (whichever later).
        const base = existing.expiresAt > now ? existing.expiresAt : now;
        const expiresAt = new Date(base.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
        return tx.agencySubscription.update({
          where: { id: existing.id },
          data: { expiresAt, lastPaymentId: paymentId, autoRenew: true },
        });
      }
      if (existing) {
        await tx.agencySubscription.update({
          where: { id: existing.id },
          data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now },
        });
      }
      const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
      return tx.agencySubscription.create({
        data: {
          agencyId,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          startedAt: now,
          expiresAt,
          autoRenew: true,
          lastPaymentId: paymentId,
        },
      });
    });
  }

  async markPastDue(id: string): Promise<AgencySubscription> {
    return this.prisma.agencySubscription.update({
      where: { id },
      data: { status: SubscriptionStatus.PAST_DUE },
    });
  }

  async markCancelled(id: string): Promise<AgencySubscription> {
    return this.prisma.agencySubscription.update({
      where: { id },
      data: { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date(), autoRenew: false },
    });
  }

  /** Sweeps subscriptions whose `expiresAt` has elapsed past the grace period. */
  expireOlderThan(cutoff: Date) {
    return this.prisma.agencySubscription.updateMany({
      where: {
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] },
        expiresAt: { lt: cutoff },
      },
      data: { status: SubscriptionStatus.EXPIRED },
    });
  }

  /**
   * Helpers used by the package-quota policy: how many PUBLISHED packages
   * the agency currently has, and the most recent PUBLISHED createdAt.
   */
  async activePackageCount(agencyId: string): Promise<number> {
    return this.prisma.package.count({
      where: { agencyId, deletedAt: null, status: PackageStatus.PUBLISHED },
    });
  }
  async lastPublishedAt(agencyId: string): Promise<Date | null> {
    const row = await this.prisma.package.findFirst({
      where: { agencyId, deletedAt: null, status: PackageStatus.PUBLISHED },
      orderBy: { publishedAt: 'desc' },
      select: { publishedAt: true },
    });
    return row?.publishedAt ?? null;
  }

  /** Used by the cron job to find candidates for monthly deduction. */
  findActiveSubscriptionsExpiringBefore(cutoff: Date): Promise<AgencySubscription[]> {
    return this.prisma.agencySubscription.findMany({
      where: { status: SubscriptionStatus.ACTIVE, expiresAt: { lt: cutoff } },
      include: { plan: true },
    });
  }

  /** Extends `expiresAt` and re-asserts ACTIVE — used after a successful renewal charge. */
  extendExpiry(id: string, newExpiry: Date): Promise<AgencySubscription> {
    return this.prisma.agencySubscription.update({
      where: { id },
      data: { expiresAt: newExpiry, status: SubscriptionStatus.ACTIVE },
    });
  }
}
