import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  Payment,
  PaymentMethod,
  PaymentProvider,
  PaymentPurpose,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import {
  PAYMENT_DEFAULTS,
  PAYMENT_PROVIDER,
  PAYMENT_PROVIDER_REGISTRY,
} from './constants/payment.constants';
import {
  CreateIntentResult,
  IPaymentProvider,
} from './interfaces/payment-provider.interface';
import { PaymentRepository } from './payment.repository';

export type PaymentSucceededHandler = (payment: Payment) => Promise<void> | void;

/**
 * PaymentService — orchestrates the payment lifecycle for every consumer
 * (subscription, wallet top-up, future booking checkouts).
 *
 * Two distinct decisions:
 *   • Active provider — `PAYMENT_PROVIDER` token. Used for `createIntent` so
 *     callers don't have to ask which gateway is on.
 *   • Webhook-routing — `PAYMENT_PROVIDER_REGISTRY` (a `Map<provider, impl>`)
 *     so an inbound webhook for `STRIPE` finds StripeProvider regardless of
 *     which gateway is the "active" one. (You can have multiple gateways
 *     accepting webhooks even when one is the default for new intents.)
 *
 * Subscription-style "post-payment" hooks:
 *   Each domain that creates a payment also calls `onSucceeded(purpose, fn)`
 *   to register a handler. When PaymentService records a SUCCEEDED status, it
 *   dispatches the matching handler. This avoids a circular import between
 *   PaymentModule and SubscriptionModule / WalletModule.
 */
@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  /** purpose → handler. Registered via onSucceeded(...) by domain modules. */
  private readonly handlers = new Map<PaymentPurpose, PaymentSucceededHandler>();

  constructor(
    private readonly repo: PaymentRepository,
    @Inject(PAYMENT_PROVIDER) private readonly active: IPaymentProvider,
    @Inject(PAYMENT_PROVIDER_REGISTRY) private readonly registry: Map<PaymentProvider, IPaymentProvider>,
  ) {}

  /** Active provider (used by FE to render the right checkout component). */
  activeProvider(): IPaymentProvider {
    return this.active;
  }

  /** Domain modules call this once at startup to wire their post-payment work. */
  onSucceeded(purpose: PaymentPurpose, handler: PaymentSucceededHandler): void {
    this.handlers.set(purpose, handler);
  }

  /**
   * Creates a Payment row + a gateway intent. Returns everything the FE
   * needs to launch the chosen gateway's checkout flow.
   */
  async createIntent(input: {
    ownerUserId: string;
    purpose: PaymentPurpose;
    referenceType: string;
    referenceId: string;
    amount: number;
    currency?: string;
    description: string;
    customerEmail?: string;
    allowedMethods?: PaymentMethod[];
    /**
     * Persisted on `Payment.gatewayPayload` so the post-payment handler can
     * recover originating context (e.g. SUBSCRIPTION reads { agencyId,
     * planId } here to resolve the activation target).
     */
    metadata?: Record<string, unknown>;
  }): Promise<{ payment: Payment; intent: CreateIntentResult }> {
    const currency = input.currency ?? PAYMENT_DEFAULTS.DEFAULT_CURRENCY;
    const provider = this.active;

    // Create the row FIRST so we have a stable internal id to thread through
    // the gateway as `metadata.tripkar_payment_id`.
    const payment = await this.repo.create({
      provider: provider.code,
      ownerUserId: input.ownerUserId,
      purpose: input.purpose,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      amount: new Prisma.Decimal(input.amount),
      currency,
      status: PaymentStatus.PENDING,
      gatewayPayload: (input.metadata ?? null) as Prisma.InputJsonValue | null,
    } as never);

    const intent = await provider.createIntent({
      paymentId: payment.id,
      amount: input.amount,
      currency,
      description: input.description,
      customerEmail: input.customerEmail,
      allowedMethods: input.allowedMethods,
    });

    const updated = await this.repo.update(payment.id, {
      providerRef: intent.providerRef,
    } as never);
    this.logger.log(
      `Payment intent created: paymentId=${payment.id} provider=${provider.code} ref=${intent.providerRef}`,
    );
    return { payment: updated, intent };
  }

  /**
   * FE-side optimistic verification (e.g. Razorpay signature confirmation).
   * The webhook is still authoritative — call this so the user sees instant
   * confirmation; reconcile via webhook later regardless.
   */
  async verify(
    paymentId: string,
    payload: Record<string, unknown>,
  ): Promise<Payment> {
    const payment = await this.repo.findById(paymentId);
    if (!payment) throw ApiError.fromDefinition(Errors.PAYMENT_NOT_FOUND);
    if (payment.status === PaymentStatus.SUCCEEDED) {
      // Re-firing handlers on a duplicate verify is wrong — already-credited
      // wallets must not double-credit.
      throw ApiError.fromDefinition(Errors.PAYMENT_ALREADY_PROCESSED);
    }

    const provider = this.providerFor(payment.provider);
    const result = await provider.verify({
      providerRef: payment.providerRef!,
      payload,
    });

    return this.applyOutcome(payment.id, result.status, {
      method: result.method,
      receipt: result.receipt,
      failureReason: result.failureReason,
    });
  }

  /**
   * Webhook entry. Called by PaymentController.webhook(). Idempotent:
   * a duplicate webhook for an already-SUCCEEDED payment is a no-op.
   */
  async handleWebhook(
    providerCode: PaymentProvider,
    rawBody: Buffer,
    headers: Record<string, unknown>,
    signature?: string,
  ): Promise<{ paymentId: string; alreadyProcessed: boolean }> {
    const provider = this.providerFor(providerCode);
    const result = await provider.handleWebhook({ rawBody, signature, headers });

    const payment = await this.repo.findById(result.paymentId);
    if (!payment) {
      this.logger.warn(`Webhook for unknown payment id=${result.paymentId}`);
      return { paymentId: result.paymentId, alreadyProcessed: true };
    }
    if (payment.status === PaymentStatus.SUCCEEDED && result.status === PaymentStatus.SUCCEEDED) {
      return { paymentId: payment.id, alreadyProcessed: true };
    }
    await this.applyOutcome(payment.id, result.status, {
      method: result.method,
      receipt: result.receipt,
      webhookSignature: signature,
    });
    return { paymentId: payment.id, alreadyProcessed: false };
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private providerFor(code: PaymentProvider): IPaymentProvider {
    const provider = this.registry.get(code);
    if (!provider) {
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: `No provider registered for ${code}.`,
      });
    }
    return provider;
  }

  /**
   * Persists the outcome and — only on a successful PENDING → SUCCEEDED
   * transition — invokes the registered handler for this purpose.
   */
  private async applyOutcome(
    paymentId: string,
    status: PaymentStatus,
    extra: {
      method?: PaymentMethod;
      receipt?: Record<string, unknown>;
      failureReason?: string;
      webhookSignature?: string;
    },
  ): Promise<Payment> {
    const beforeStatus = (await this.repo.findById(paymentId))?.status ?? PaymentStatus.PENDING;
    const updated = await this.repo.transitionStatus(paymentId, status, {
      method: extra.method,
      gatewayPayload: extra.receipt as unknown as Prisma.JsonValue | undefined,
      failureReason: extra.failureReason,
      webhookSignature: extra.webhookSignature,
    });

    const becameSucceeded =
      status === PaymentStatus.SUCCEEDED && beforeStatus !== PaymentStatus.SUCCEEDED;
    if (becameSucceeded) {
      const handler = this.handlers.get(updated.purpose);
      if (handler) {
        try {
          await handler(updated);
        } catch (err) {
          // Do NOT roll back the payment row — the gateway has the user's
          // money. Log loudly so on-call can reconcile.
          this.logger.error(
            `Post-payment handler failed for paymentId=${paymentId} purpose=${updated.purpose}`,
            err as Error,
          );
        }
      }
    }
    return updated;
  }
}
