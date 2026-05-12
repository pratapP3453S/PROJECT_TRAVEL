export type SubscriptionPlanCode = 'STARTER' | 'GROWTH' | 'PROFESSIONAL' | 'ENTERPRISE';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'TRIALING';

export interface SubscriptionPlan {
  id: string;
  code: SubscriptionPlanCode;
  name: string;
  description: string | null;
  price: string;       // Decimal serialised as string
  currency: string;
  durationDays: number;
  packageUploadCooldownHours: number;
  /** -1 = unlimited */
  maxActivePackages: number;
  packageActiveDays: number;
  commissionPercent: string;
  platformFeeFlat: string;
  isPublic: boolean;
  isActive: boolean;
}

export interface AgencySubscription {
  id: string;
  agencyId: string;
  planId: string;
  status: SubscriptionStatus;
  startedAt: string;
  expiresAt: string;
  cancelledAt: string | null;
  autoRenew: boolean;
  lastPaymentId: string | null;
  plan?: SubscriptionPlan;
}
