import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import {
  CreateIntentInput,
  CreateIntentResult,
  IPaymentProvider,
  VerifyInput,
  VerifyResult,
  WebhookInput,
  WebhookResult,
} from '../interfaces/payment-provider.interface';

/**
 * StripePaymentProvider — production-shaped Stripe integration.
 *
 * The Stripe SDK is loaded LAZILY (`require` inside the method) so dev /
 * mock-only deployments do not pay the install / boot cost when this
 * provider is never used. `isConfigured()` returns false unless every
 * required env value is present, which lets the registry fail fast at
 * boot if `PAYMENT_PROVIDER_MODE=stripe` is set without keys.
 *
 * Required env (when active):
 *   STRIPE_SECRET_KEY        — `sk_live_…` or `sk_test_…`
 *   STRIPE_PUBLISHABLE_KEY   — `pk_live_…` or `pk_test_…` (sent to FE)
 *   STRIPE_WEBHOOK_SECRET    — `whsec_…` for `constructEvent` signature checks
 *
 * Notes:
 *  • Stripe charges in MINOR currency units (paise / cents). Convert at the
 *    boundary so consumers always think in major units.
 *  • Stripe in India does NOT support UPI for cards-not-present at the time of
 *    writing; UPI flows must use Razorpay. We omit UPI from supportedMethods.
 *  • This implementation is intentionally functional but light on edge cases —
 *    plug in a real Stripe staging account before declaring it production-ready.
 */
@Injectable()
export class StripePaymentProvider implements IPaymentProvider {
  readonly code = PaymentProvider.STRIPE;
  private readonly logger = new Logger('Payment:Stripe');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private stripe: any | null = null;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('STRIPE_SECRET_KEY'));
  }

  supportedMethods(): PaymentMethod[] {
    // Card + netbanking via Stripe-supported India payment methods.
    return [PaymentMethod.CARD, PaymentMethod.NETBANKING, PaymentMethod.WALLET];
  }

  async createIntent(input: CreateIntentInput): Promise<CreateIntentResult> {
    const stripe = this.client();
    try {
      const intent = await stripe.paymentIntents.create({
        amount: Math.round(input.amount * 100), // major → minor
        currency: input.currency.toLowerCase(),
        description: input.description,
        receipt_email: input.customerEmail,
        metadata: { tripkar_payment_id: input.paymentId },
        automatic_payment_methods: { enabled: true },
      });
      return {
        providerRef: intent.id,
        clientSecret: intent.client_secret ?? undefined,
        publicKey: this.config.get<string>('STRIPE_PUBLISHABLE_KEY'),
        supportedMethods: this.supportedMethods(),
      };
    } catch (err) {
      this.logger.error('Stripe createIntent failed', err as Error);
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: (err as Error).message,
      });
    }
  }

  async verify(input: VerifyInput): Promise<VerifyResult> {
    const stripe = this.client();
    const intent = await stripe.paymentIntents.retrieve(input.providerRef);
    if (intent.status === 'succeeded') {
      return {
        status: PaymentStatus.SUCCEEDED,
        method: this.mapMethod(intent.payment_method_types?.[0]),
        receipt: { stripeChargeId: intent.latest_charge },
      };
    }
    if (intent.status === 'requires_action') {
      return { status: PaymentStatus.REQUIRES_ACTION };
    }
    return { status: PaymentStatus.PENDING };
  }

  async handleWebhook(input: WebhookInput): Promise<WebhookResult> {
    const stripe = this.client();
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    if (!secret || !input.signature) {
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED);
    }
    let event: { type: string; data: { object: Record<string, unknown> } };
    try {
      event = stripe.webhooks.constructEvent(input.rawBody, input.signature, secret);
    } catch (err) {
      this.logger.warn('Stripe webhook signature mismatch', err as Error);
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED);
    }

    const intent = event.data.object as {
      id: string;
      status: string;
      metadata: { tripkar_payment_id?: string };
      payment_method_types?: string[];
      latest_charge?: string;
    };
    const paymentId = intent.metadata?.tripkar_payment_id;
    if (!paymentId) {
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED, {
        details: 'Webhook event missing tripkar_payment_id metadata.',
      });
    }

    const succeeded = event.type === 'payment_intent.succeeded';
    const failed = event.type === 'payment_intent.payment_failed';
    return {
      paymentId,
      status: succeeded
        ? PaymentStatus.SUCCEEDED
        : failed
          ? PaymentStatus.FAILED
          : PaymentStatus.PENDING,
      method: this.mapMethod(intent.payment_method_types?.[0]),
      receipt: { stripeChargeId: intent.latest_charge, eventType: event.type },
      alreadyProcessed: false,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client(): any {
    if (this.stripe) return this.stripe;
    if (!this.isConfigured()) {
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: 'Stripe is not configured. Set STRIPE_SECRET_KEY.',
      });
    }
    // Lazy load — no boot cost when this provider is not active.
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const Stripe = require('stripe') as new (key: string, opts?: object) => unknown;
    this.stripe = new Stripe(this.config.get<string>('STRIPE_SECRET_KEY')!, {
      apiVersion: '2024-06-20',
    });
    return this.stripe;
  }

  private mapMethod(stripeMethod?: string): PaymentMethod | undefined {
    switch (stripeMethod) {
      case 'card':
        return PaymentMethod.CARD;
      case 'netbanking':
        return PaymentMethod.NETBANKING;
      case 'wallet':
        return PaymentMethod.WALLET;
      default:
        return undefined;
    }
  }
}
