import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';
import { createHmac } from 'crypto';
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
 * RazorpayPaymentProvider — production-shaped Razorpay integration.
 *
 * Razorpay is the right choice for the Indian market because it natively
 * supports UPI alongside cards / netbanking / wallets. The flow is:
 *
 *   1. createIntent() → server creates an Order, returns { orderId, key_id }.
 *   2. FE launches Razorpay Checkout JS with that orderId.
 *   3. On success the FE receives { razorpay_order_id, razorpay_payment_id,
 *      razorpay_signature } and POSTs them to verify().
 *   4. verify() validates the HMAC SHA256 signature using key_secret.
 *   5. The webhook (handleWebhook) is the authoritative confirmation —
 *      verify() is the FE-side optimistic check.
 *
 * Required env (when active):
 *   RAZORPAY_KEY_ID         — `rzp_test_…` / `rzp_live_…`
 *   RAZORPAY_KEY_SECRET     — server-side secret
 *   RAZORPAY_WEBHOOK_SECRET — webhook signing secret
 *
 * Note on amounts: Razorpay also charges in MINOR units (paise).
 */
@Injectable()
export class RazorpayPaymentProvider implements IPaymentProvider {
  readonly code = PaymentProvider.RAZORPAY;
  private readonly logger = new Logger('Payment:Razorpay');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private rzp: any | null = null;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>('RAZORPAY_KEY_ID') &&
        this.config.get<string>('RAZORPAY_KEY_SECRET'),
    );
  }

  supportedMethods(): PaymentMethod[] {
    // The full Indian payment-method palette.
    return [
      PaymentMethod.CARD,
      PaymentMethod.UPI,
      PaymentMethod.NETBANKING,
      PaymentMethod.WALLET,
    ];
  }

  async createIntent(input: CreateIntentInput): Promise<CreateIntentResult> {
    const rzp = this.client();
    try {
      const order = await rzp.orders.create({
        amount: Math.round(input.amount * 100),
        currency: input.currency,
        receipt: input.paymentId,
        notes: { tripkar_payment_id: input.paymentId },
      });
      return {
        providerRef: order.id as string,
        razorpayOrderId: order.id as string,
        publicKey: this.config.get<string>('RAZORPAY_KEY_ID'),
        supportedMethods: this.supportedMethods(),
      };
    } catch (err) {
      this.logger.error('Razorpay createIntent failed', err as Error);
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: (err as Error).message,
      });
    }
  }

  /**
   * Verify the Razorpay signature returned to the frontend after a successful
   * checkout. The signature is HMAC_SHA256(`${orderId}|${paymentId}`, secret).
   */
  async verify(input: VerifyInput): Promise<VerifyResult> {
    const orderId = input.providerRef;
    const razorpayPaymentId = input.payload.razorpay_payment_id as string;
    const signature = input.payload.razorpay_signature as string;
    const secret = this.config.get<string>('RAZORPAY_KEY_SECRET');
    if (!secret) {
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: 'Razorpay key secret is not configured.',
      });
    }

    const expected = createHmac('sha256', secret)
      .update(`${orderId}|${razorpayPaymentId}`)
      .digest('hex');
    if (expected !== signature) {
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED);
    }

    // Pull payment-method detail from the gateway record.
    const rzp = this.client();
    const remote = await rzp.payments.fetch(razorpayPaymentId);
    return {
      status: PaymentStatus.SUCCEEDED,
      method: this.mapMethod(remote.method as string),
      receipt: { razorpayPaymentId, method: remote.method, vpa: remote.vpa },
    };
  }

  async handleWebhook(input: WebhookInput): Promise<WebhookResult> {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret || !input.signature) {
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED);
    }
    const raw = typeof input.rawBody === 'string' ? input.rawBody : input.rawBody.toString('utf8');
    const expected = createHmac('sha256', secret).update(raw).digest('hex');
    if (expected !== input.signature) {
      this.logger.warn('Razorpay webhook signature mismatch.');
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED);
    }

    const event = JSON.parse(raw) as {
      event: string;
      payload: { payment: { entity: Record<string, unknown> } };
    };
    const payment = event.payload.payment.entity as {
      id: string;
      status: string;
      method?: string;
      notes?: { tripkar_payment_id?: string };
    };
    const paymentId = payment.notes?.tripkar_payment_id;
    if (!paymentId) {
      throw ApiError.fromDefinition(Errors.PAYMENT_VERIFICATION_FAILED, {
        details: 'Webhook event missing tripkar_payment_id note.',
      });
    }

    return {
      paymentId,
      status:
        event.event === 'payment.captured' || payment.status === 'captured'
          ? PaymentStatus.SUCCEEDED
          : event.event === 'payment.failed'
            ? PaymentStatus.FAILED
            : PaymentStatus.PENDING,
      method: this.mapMethod(payment.method),
      receipt: { razorpayPaymentId: payment.id, eventType: event.event },
      alreadyProcessed: false,
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client(): any {
    if (this.rzp) return this.rzp;
    if (!this.isConfigured()) {
      throw ApiError.fromDefinition(Errors.PAYMENT_PROVIDER_FAILED, {
        details: 'Razorpay is not configured. Set RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET.',
      });
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const Razorpay = require('razorpay') as new (opts: { key_id: string; key_secret: string }) => unknown;
    this.rzp = new Razorpay({
      key_id: this.config.get<string>('RAZORPAY_KEY_ID')!,
      key_secret: this.config.get<string>('RAZORPAY_KEY_SECRET')!,
    });
    return this.rzp;
  }

  private mapMethod(method?: string): PaymentMethod | undefined {
    switch (method) {
      case 'card':
        return PaymentMethod.CARD;
      case 'upi':
        return PaymentMethod.UPI;
      case 'netbanking':
        return PaymentMethod.NETBANKING;
      case 'wallet':
        return PaymentMethod.WALLET;
      default:
        return undefined;
    }
  }
}
