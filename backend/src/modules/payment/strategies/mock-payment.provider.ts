import { Injectable, Logger } from '@nestjs/common';
import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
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
 * MockPaymentProvider — default IPaymentProvider.
 *
 * What it does:
 *   • createIntent(): mints a synthetic providerRef and a redirectUrl the
 *     frontend can use to render a fake "select method → pay" page.
 *   • verify(): branches on payload.simulate ('success' | 'fail') so the
 *     frontend can drive happy + sad paths without external dependencies.
 *   • handleWebhook(): same payload contract as verify — call the test
 *     `POST /payments/test/webhook` endpoint to flip a payment to SUCCEEDED.
 *
 * Why default:
 *   The full subscription / wallet / booking pipeline must work end-to-end on
 *   a fresh checkout with no third-party credentials. Switching to Stripe or
 *   Razorpay is one env value (`PAYMENT_PROVIDER_MODE=stripe`) — no consumer
 *   change.
 */
@Injectable()
export class MockPaymentProvider implements IPaymentProvider {
  readonly code = PaymentProvider.MOCK;
  private readonly logger = new Logger('Payment:Mock');

  isConfigured(): boolean {
    return true;
  }

  supportedMethods(): PaymentMethod[] {
    return [PaymentMethod.CARD, PaymentMethod.UPI, PaymentMethod.NETBANKING, PaymentMethod.WALLET];
  }

  async createIntent(input: CreateIntentInput): Promise<CreateIntentResult> {
    const providerRef = `mock_${randomUUID()}`;
    this.logger.log(
      `Intent created paymentId=${input.paymentId} providerRef=${providerRef} amount=${input.amount} ${input.currency}`,
    );
    return {
      providerRef,
      redirectUrl: `/payments/mock/checkout?ref=${providerRef}&amount=${input.amount}&currency=${input.currency}`,
      supportedMethods: this.supportedMethods(),
    };
  }

  async verify(input: VerifyInput): Promise<VerifyResult> {
    const simulate = (input.payload?.simulate as string) ?? 'success';
    if (simulate === 'fail') {
      return {
        status: PaymentStatus.FAILED,
        failureReason: (input.payload?.reason as string) ?? 'Mock payment failed.',
      };
    }
    return {
      status: PaymentStatus.SUCCEEDED,
      method: (input.payload?.method as PaymentMethod) ?? PaymentMethod.CARD,
      receipt: { mockReceiptId: randomUUID() },
    };
  }

  async handleWebhook(input: WebhookInput): Promise<WebhookResult> {
    // The test endpoint POSTs JSON like { paymentId, simulate }, so we
    // accept the body verbatim. In production, real providers parse the
    // gateway envelope and resolve our paymentId from `metadata`.
    const body =
      typeof input.rawBody === 'string'
        ? (JSON.parse(input.rawBody) as Record<string, unknown>)
        : (JSON.parse(input.rawBody.toString('utf8')) as Record<string, unknown>);

    const paymentId = body.paymentId as string;
    const simulate = (body.simulate as string) ?? 'success';

    return {
      paymentId,
      status: simulate === 'fail' ? PaymentStatus.FAILED : PaymentStatus.SUCCEEDED,
      method: (body.method as PaymentMethod) ?? PaymentMethod.CARD,
      receipt: body,
      alreadyProcessed: false,
    };
  }
}
