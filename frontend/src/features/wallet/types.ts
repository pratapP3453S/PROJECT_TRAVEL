export type WalletOwnerType = 'USER' | 'AGENCY' | 'PLATFORM';

export type WalletTransactionType = 'CREDIT' | 'DEBIT';

export type WalletTransactionCategory =
  | 'BOOKING_PAYOUT'
  | 'BOOKING_PAYMENT'
  | 'PLATFORM_FEE'
  | 'SUBSCRIPTION_CHARGE'
  | 'REFUND'
  | 'WITHDRAWAL'
  | 'TOPUP'
  | 'ADJUSTMENT'
  | 'REFERRAL_REWARD';

export interface Wallet {
  id: string;
  ownerType: WalletOwnerType;
  ownerId: string;
  balance: string;
  currency: string;
}

export interface WalletTransaction {
  id: string;
  walletId: string;
  type: WalletTransactionType;
  category: WalletTransactionCategory;
  amount: string;          // signed
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export const CATEGORY_LABELS: Record<WalletTransactionCategory, string> = {
  BOOKING_PAYOUT: 'Booking payout',
  BOOKING_PAYMENT: 'Booking payment',
  PLATFORM_FEE: 'Platform fee',
  SUBSCRIPTION_CHARGE: 'Subscription charge',
  REFUND: 'Refund',
  WITHDRAWAL: 'Withdrawal',
  TOPUP: 'Top-up',
  ADJUSTMENT: 'Adjustment',
  REFERRAL_REWARD: 'Referral reward',
};
