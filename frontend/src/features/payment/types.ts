export type PaymentProvider = 'MOCK' | 'STRIPE' | 'RAZORPAY';
export type PaymentMethod = 'CARD' | 'UPI' | 'NETBANKING' | 'WALLET' | 'OTHER';
export type PaymentPurpose = 'SUBSCRIPTION' | 'WALLET_TOPUP' | 'BOOKING';
export type PaymentStatus =
  | 'PENDING'
  | 'REQUIRES_ACTION'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface Payment {
  id: string;
  provider: PaymentProvider;
  providerRef: string | null;
  ownerUserId: string;
  purpose: PaymentPurpose;
  referenceType: string;
  referenceId: string;
  amount: string;
  currency: string;
  method: PaymentMethod | null;
  status: PaymentStatus;
  failureReason: string | null;
  completedAt: string | null;
  createdAt: string;
}

/** Server returns this for every checkout creation. */
export interface PaymentIntent {
  payment: Payment;
  intent: {
    providerRef: string;
    /** Stripe Elements client secret. */
    clientSecret?: string;
    /** Razorpay order id (mirrors providerRef). */
    razorpayOrderId?: string;
    /** Hosted-checkout URL — mock uses this for the synthetic UI. */
    redirectUrl?: string;
    /** Stripe `pk_…` / Razorpay `rzp_…` key safe to ship to FE. */
    publicKey?: string;
    supportedMethods?: PaymentMethod[];
  };
}

/** UI label + chip color for each method. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CARD: 'Credit / debit card',
  UPI: 'UPI',
  NETBANKING: 'Net banking',
  WALLET: 'Wallet (Paytm / PhonePe / etc.)',
  OTHER: 'Other',
};
