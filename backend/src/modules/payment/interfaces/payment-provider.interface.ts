import { PaymentMethod, PaymentProvider, PaymentStatus } from '@prisma/client';

/**
 * CreateIntentInput — what callers (Subscription, WalletTopup, Booking) supply
 * to a provider when they want to charge money.
 */
export interface CreateIntentInput {
  paymentId: string;          // our internal Payment.id — reused as `metadata.tripkar_payment_id`
  amount: number;             // major units (₹), provider adapter converts to minor (paise) if needed
  currency: string;
  description: string;
  customerEmail?: string;
  /** Methods the caller wants the provider to allow on the checkout session. */
  allowedMethods?: PaymentMethod[];
  /** Where to bounce the user after success (used by hosted-checkout providers). */
  successUrl?: string;
  cancelUrl?: string;
}

/**
 * CreateIntentResult — what providers hand back. Frontend uses this to render
 * the next step: a redirect (hosted), an inline checkout (Stripe Elements / Razorpay
 * Checkout JS), or — for the mock provider — a synthetic success URL.
 */
export interface CreateIntentResult {
  providerRef: string;        // payment_intent / order id — saved on Payment.providerRef
  clientSecret?: string;      // Stripe payment_intent.client_secret
  /** Razorpay order id (separate from providerRef in case downstream needs both). */
  razorpayOrderId?: string;
  /** Hosted-checkout / mock-success URL the client navigates to. */
  redirectUrl?: string;
  publicKey?: string;         // Stripe publishable / Razorpay key_id (safe to ship to FE)
  /** Echoes back the supported method list for client-side rendering. */
  supportedMethods?: PaymentMethod[];
}

/**
 * VerifyInput — what the client sends back after the user completes the
 * gateway flow. Each adapter knows how to interpret its own bag.
 */
export interface VerifyInput {
  providerRef: string;
  /** Razorpay: razorpay_payment_id, razorpay_signature. */
  /** Stripe: payment_intent client confirmation result. */
  /** Mock: { simulate: 'success' | 'fail' }. */
  payload: Record<string, unknown>;
}

export interface VerifyResult {
  status: PaymentStatus;
  method?: PaymentMethod;
  receipt?: Record<string, unknown>;
  failureReason?: string;
}

export interface WebhookInput {
  rawBody: Buffer | string;
  signature?: string;
  headers: Record<string, unknown>;
}

export interface WebhookResult {
  /** Our Payment.id resolved from the gateway's metadata. */
  paymentId: string;
  status: PaymentStatus;
  method?: PaymentMethod;
  receipt?: Record<string, unknown>;
  /** True if this webhook should be a no-op (replay, status didn't change). */
  alreadyProcessed: boolean;
}

/**
 * IPaymentProvider — strategy interface every gateway adapter implements.
 *
 * Lifecycle:
 *   1. createIntent()    → server-side; returns the data the FE needs to launch the flow.
 *   2. (FE collects payment via the gateway's hosted UI / SDK)
 *   3. verify()          → optional synchronous confirmation when the gateway
 *                          provides a signature on the FE redirect.
 *   4. handleWebhook()   → authoritative async confirmation; safe to call
 *                          repeatedly (must be idempotent).
 *
 * Implementations:
 *   • MockPaymentProvider     — default; no real gateway, simulates success on a webhook ping
 *   • StripePaymentProvider   — production-shaped Stripe integration
 *   • RazorpayPaymentProvider — production-shaped Razorpay integration
 */
export interface IPaymentProvider {
  /** Discriminator — equals the Prisma `PaymentProvider` enum value. */
  readonly code: PaymentProvider;
  /** True when the provider has the credentials it needs to operate. */
  isConfigured(): boolean;
  /** Methods this provider can charge (used by FE to render method chips). */
  supportedMethods(): PaymentMethod[];

  createIntent(input: CreateIntentInput): Promise<CreateIntentResult>;
  verify(input: VerifyInput): Promise<VerifyResult>;
  handleWebhook(input: WebhookInput): Promise<WebhookResult>;
}
