import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  AgencySubscription,
  PaymentPurpose,
  SubscriptionPlan,
  WalletOwnerType,
  WalletTransactionCategory,
} from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { AgencyRepository } from '../agency/agency.repository';
import { PaymentService } from '../payment/payment.service';
import { WalletService } from '../wallet/wallet.service';
import { PACKAGE_QUOTA_POLICY } from './constants/subscription.constants';
import { IPackageQuotaPolicy } from './interfaces/package-quota-policy.interface';
import { SubscriptionRepository } from './subscription.repository';

/**
 * SubscriptionService — owns the agency subscription lifecycle.
 *
 * Public surface (in order of typical use):
 *   listPublicPlans()                — what the FE pricing page shows.
 *   currentForAgency(ownerId)        — agency dashboard "My plan" card.
 *   startCheckout(ownerId, planId)   — creates a Payment intent; subscription
 *                                      is activated by the PAYMENT_SUCCEEDED
 *                                      handler we register at module init.
 *   cancel(subscriptionId)           — flips autoRenew off + status=CANCELLED.
 *   guardCanPublish(agency)          — used by PackageService.create. Throws
 *                                      SUBSCRIPTION_REQUIRED / PAST_DUE / quota.
 *   chargeMonthlyDeduction(sub, plan)— called by the cron job + admin-test API.
 *
 * Post-payment activation (registered at boot via PaymentService.onSucceeded):
 *   Activation is idempotent — `activateAfterPayment` extends the same row
 *   on a same-plan renewal, so duplicate webhook delivery is safe.
 */
@Injectable()
export class SubscriptionService implements OnModuleInit {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly subscriptionRepository: SubscriptionRepository,
    private readonly agencyRepository: AgencyRepository,
    private readonly paymentService: PaymentService,
    private readonly walletService: WalletService,
    private readonly cache: CacheService,
    @Inject(PACKAGE_QUOTA_POLICY) private readonly quotaPolicy: IPackageQuotaPolicy,
  ) {}

  /**
   * Wire the post-payment handler ONCE. Loosely-coupled across modules so
   * Payment ↔ Subscription doesn't form a Nest circular import.
   */
  onModuleInit(): void {
    this.paymentService.onSucceeded(PaymentPurpose.SUBSCRIPTION, async (payment) => {
      // referenceId === a placeholder we wrote at startCheckout time. We
      // resolve plan + agency directly off the Payment row's metadata.
      const meta = (payment.gatewayPayload ?? {}) as { agencyId?: string; planId?: string };
      const agencyId = meta.agencyId;
      const planId = meta.planId;
      if (!agencyId || !planId) {
        this.logger.error(
          `Payment SUCCEEDED but missing agencyId/planId in metadata. paymentId=${payment.id}`,
        );
        return;
      }
      const plan = await this.subscriptionRepository.findPlanById(planId);
      if (!plan) {
        this.logger.error(`Plan not found for activation: planId=${planId}`);
        return;
      }
      await this.subscriptionRepository.activateAfterPayment(agencyId, plan, payment.id);
      this.logger.log(`Subscription activated agency=${agencyId} plan=${plan.code}`);
    });
  }

  // ─── Reads ─────────────────────────────────────────────────────────────

  /** Plans are essentially static — cache for 1 hour. Admin must call invalidatePlans() on any change. */
  listPublicPlans(): Promise<SubscriptionPlan[]> {
    return this.cache.getOrSet(
      CACHE_KEYS.SUBSCRIPTION_PLANS(),
      () => this.subscriptionRepository.publicPlans(),
      3600,
    );
  }

  async currentForAgencyOwner(ownerId: string): Promise<AgencySubscription | null> {
    const agency = await this.agencyRepository.findByOwnerId(ownerId);
    if (!agency) return null;
    return this.subscriptionRepository.findActiveForAgency(agency.id);
  }

  // ─── Checkout ──────────────────────────────────────────────────────────

  /**
   * Starts a checkout for `planId`. Returns the gateway intent the FE needs
   * to launch the chosen provider. The actual subscription row is created
   * by the post-payment handler — until then nothing is activated.
   */
  async startCheckout(ownerId: string, planId: string, customerEmail: string) {
    const agency = await this.agencyRepository.findByOwnerId(ownerId);
    if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);
    const plan = await this.subscriptionRepository.findPlanById(planId);
    if (!plan || !plan.isActive) {
      throw ApiError.fromDefinition(Errors.SUBSCRIPTION_PLAN_NOT_FOUND);
    }

    // We don't have an AgencySubscription.id yet — use the agency.id as the
    // payment's referenceId so support tooling can link the payment back.
    // The metadata bag persists on `Payment.gatewayPayload` so the
    // post-payment handler can resolve { agencyId, planId } without a state
    // map.
    return this.paymentService.createIntent({
      ownerUserId: ownerId,
      purpose: PaymentPurpose.SUBSCRIPTION,
      referenceType: 'AGENCY',
      referenceId: agency.id,
      amount: Number(plan.price.toString()),
      currency: plan.currency,
      description: `${plan.name} subscription`,
      customerEmail,
      metadata: { agencyId: agency.id, planId: plan.id, planCode: plan.code },
    });
  }

  // ─── Mutations ─────────────────────────────────────────────────────────

  async cancel(subscriptionId: string, ownerId: string): Promise<AgencySubscription> {
    const sub = await this.subscriptionRepository.findById(subscriptionId);
    if (!sub) throw ApiError.fromDefinition(Errors.SUBSCRIPTION_NOT_FOUND);
    const agency = await this.agencyRepository.findByOwnerId(ownerId);
    if (!agency || agency.id !== sub.agencyId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    const cancelled = await this.subscriptionRepository.markCancelled(sub.id);
    await this.cache.del(CACHE_KEYS.SUBSCRIPTION_ACTIVE(sub.agencyId));
    return cancelled;
  }

  // ─── Package-quota guard (called by PackageService.create) ──────────────

  /**
   * Enforces the "do you have an active subscription that allows another
   * package right now?" rule. Throws a typed ApiError on rejection.
   */
  async guardCanPublish(agencyId: string): Promise<void> {
    const subscription = await this.subscriptionRepository.findActiveForAgency(agencyId);
    if (!subscription) throw ApiError.fromDefinition(Errors.SUBSCRIPTION_REQUIRED);
    if (subscription.status === 'PAST_DUE') {
      throw ApiError.fromDefinition(Errors.SUBSCRIPTION_PAST_DUE);
    }
    const plan = await this.subscriptionRepository.findPlanById(subscription.planId);
    if (!plan) throw ApiError.fromDefinition(Errors.SUBSCRIPTION_PLAN_NOT_FOUND);

    const [activePackageCount, lastPublishedAt] = await Promise.all([
      this.subscriptionRepository.activePackageCount(agencyId),
      this.subscriptionRepository.lastPublishedAt(agencyId),
    ]);

    this.quotaPolicy.assertCanPublish({
      agencyId,
      subscription,
      plan,
      activePackageCount,
      lastPublishedAt,
    });
  }

  // ─── Cron-driven monthly deduction ─────────────────────────────────────

  /**
   * Charges the agency's wallet for one cycle of the active plan.
   *
   * Outcome:
   *   • Sufficient balance → DEBIT wallet, extend `expiresAt` by one cycle.
   *   • Insufficient       → mark subscription PAST_DUE; the next cron run
   *                          will retry.
   *
   * Idempotent on `(SUBSCRIPTION, subscription.id, SUBSCRIPTION_CHARGE)` so
   * a job retry does not double-debit.
   */
  async chargeMonthlyDeduction(
    subscription: AgencySubscription & { plan?: SubscriptionPlan },
  ): Promise<{ status: 'CHARGED' | 'PAST_DUE'; transactionId?: string }> {
    const plan = subscription.plan ?? (await this.subscriptionRepository.findPlanById(subscription.planId));
    if (!plan) throw ApiError.fromDefinition(Errors.SUBSCRIPTION_PLAN_NOT_FOUND);

    const amount = Number(plan.price.toString());
    try {
      const tx = await this.walletService.debit(WalletOwnerType.AGENCY, subscription.agencyId, {
        amount,
        category: WalletTransactionCategory.SUBSCRIPTION_CHARGE,
        referenceType: 'SUBSCRIPTION',
        referenceId: subscription.id,
        description: `Monthly ${plan.name} subscription deduction`,
      });
      // Extend the subscription by one billing cycle.
      const nextExpiry = new Date(
        subscription.expiresAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000,
      );
      await this.subscriptionRepository.extendExpiry(subscription.id, nextExpiry);
      this.logger.log(
        `Monthly deduction OK agency=${subscription.agencyId} sub=${subscription.id} amount=${amount}`,
      );
      return { status: 'CHARGED', transactionId: tx.id };
    } catch (err) {
      // Insufficient funds → flip to PAST_DUE so the package guard refuses
      // new uploads. The next cron pass retries.
      if (err instanceof ApiError && err.code === Errors.WALLET_INSUFFICIENT_FUNDS.code) {
        await this.subscriptionRepository.markPastDue(subscription.id);
        this.logger.warn(
          `Monthly deduction insufficient funds agency=${subscription.agencyId} sub=${subscription.id}`,
        );
        return { status: 'PAST_DUE' };
      }
      throw err;
    }
  }

  /** Used by the cron job to enumerate due subscriptions. */
  dueForChargeBefore(cutoff: Date) {
    return this.subscriptionRepository.findActiveSubscriptionsExpiringBefore(cutoff);
  }

  /** Used by the package-expiration cron to compute `expiresAt`. Cached 300s. */
  async resolveActivePlan(agencyId: string): Promise<SubscriptionPlan | null> {
    return this.cache.getOrSet(
      CACHE_KEYS.SUBSCRIPTION_ACTIVE(agencyId),
      async () => {
        const sub = await this.subscriptionRepository.findActiveForAgency(agencyId);
        if (!sub) return null as unknown as SubscriptionPlan;
        return this.subscriptionRepository.findPlanById(sub.planId);
      },
      300,
    );
  }
}
