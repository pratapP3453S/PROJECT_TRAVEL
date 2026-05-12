import { DynamicModule, Global, Module, Provider, Type } from '@nestjs/common';
import { PaymentProvider as PaymentProviderEnum } from '@prisma/client';
import {
  PAYMENT_PROVIDER,
  PAYMENT_PROVIDER_REGISTRY,
  PaymentProviderMode,
} from './constants/payment.constants';
import { IPaymentProvider } from './interfaces/payment-provider.interface';
import { PaymentController } from './payment.controller';
import { PaymentRepository } from './payment.repository';
import { PaymentService } from './payment.service';
import { MockPaymentProvider } from './strategies/mock-payment.provider';
import { RazorpayPaymentProvider } from './strategies/razorpay-payment.provider';
import { StripePaymentProvider } from './strategies/stripe-payment.provider';

/**
 * Payment provider registry — the OCP extension surface.
 *
 * Two related concepts:
 *   • ACTIVE provider — picked by `PAYMENT_PROVIDER_MODE` env. New intents go
 *     through this one. Bound to the `PAYMENT_PROVIDER` token.
 *   • PROVIDER REGISTRY — the multi-provider Map<PaymentProvider, impl>. ALL
 *     three classes are instantiated and registered (lazy-loaded SDKs mean
 *     the cost is negligible) so webhooks for any provider find their handler
 *     regardless of which one is active.
 *
 * Adding a new gateway:
 *   1. Implement IPaymentProvider in ./strategies/<name>-payment.provider.ts
 *   2. Add the class to PROVIDER_CLASSES below
 *   3. Add the env mode mapping in ACTIVE_REGISTRY
 *
 * PaymentService and every consumer stay untouched.
 */
type ProviderClass = Type<IPaymentProvider>;

const PROVIDER_CLASSES: ProviderClass[] = [
  MockPaymentProvider,
  StripePaymentProvider,
  RazorpayPaymentProvider,
];

const ACTIVE_REGISTRY: Record<PaymentProviderMode, ProviderClass> = {
  mock: MockPaymentProvider,
  stripe: StripePaymentProvider,
  razorpay: RazorpayPaymentProvider,
};

/**
 * PaymentModule — `@Global` because subscription / wallet / booking all
 * inject `PaymentService` and we don't want every domain re-importing this.
 *
 * `forRoot()` wires:
 *   • each concrete provider class (lazy SDK init means no boot cost when unused)
 *   • PAYMENT_PROVIDER → the active class (env-selected)
 *   • PAYMENT_PROVIDER_REGISTRY → Map<code, instance> for webhook dispatch
 */
@Global()
@Module({})
export class PaymentModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.PAYMENT_PROVIDER_MODE || 'mock') as PaymentProviderMode;
    const ActiveClass = ACTIVE_REGISTRY[mode];
    if (!ActiveClass) {
      throw new Error(
        `PaymentModule: no provider registered for PAYMENT_PROVIDER_MODE="${mode}". ` +
          `Supported: ${Object.keys(ACTIVE_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      ...PROVIDER_CLASSES,
      PaymentRepository,
      PaymentService,
      { provide: PAYMENT_PROVIDER, useExisting: ActiveClass },
      {
        provide: PAYMENT_PROVIDER_REGISTRY,
        useFactory: (...impls: IPaymentProvider[]) => {
          const map = new Map<PaymentProviderEnum, IPaymentProvider>();
          impls.forEach((p) => map.set(p.code, p));
          return map;
        },
        inject: PROVIDER_CLASSES,
      },
    ];

    return {
      module: PaymentModule,
      controllers: [PaymentController],
      providers,
      exports: [PaymentService, PaymentRepository, PAYMENT_PROVIDER, PAYMENT_PROVIDER_REGISTRY],
    };
  }

  static register(): DynamicModule {
    return PaymentModule.forRoot();
  }
}
