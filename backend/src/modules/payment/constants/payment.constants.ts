/**
 * Payment module — DI tokens and feature constants.
 *
 * The DI token resolves to whichever IPaymentProvider class the module bound
 * at boot, based on `PAYMENT_PROVIDER_MODE`. Adding a new gateway is a class
 * + a registry entry — never a service edit.
 */
export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');
/** Multi-provider list — every registered IPaymentProvider, keyed by code. */
export const PAYMENT_PROVIDER_REGISTRY = Symbol('PAYMENT_PROVIDER_REGISTRY');

export type PaymentProviderMode = 'mock' | 'stripe' | 'razorpay';

export const PAYMENT_DEFAULTS = {
  /** ISO 4217 default currency. Subscription / wallet / booking flows all use INR. */
  DEFAULT_CURRENCY: 'INR',
} as const;
