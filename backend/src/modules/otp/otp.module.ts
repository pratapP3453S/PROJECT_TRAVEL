import { DynamicModule, Global, Module, Provider, Type } from '@nestjs/common';
import {
  OTP_GENERATOR,
  OTP_STORE,
  OtpGeneratorMode,
  OtpStoreMode,
} from './constants/otp.constants';
import { IOtpGenerator } from './interfaces/otp-generator.interface';
import { IOtpStore } from './interfaces/otp-store.interface';
import { OtpService } from './otp.service';
import { InMemoryOtpStore } from './strategies/in-memory-otp.store';
import { Numeric4Generator, Numeric6Generator } from './strategies/numeric-otp.generator';

/**
 * OTP strategy registries — the OCP extension surface.
 *
 *   • OTP_STORE_MODE      → in-memory (default), redis (planned)
 *   • OTP_GENERATOR_MODE  → numeric-6 (default), numeric-4
 *
 * Adding RedisOtpStore is a class + a registry entry — never an OtpService
 * edit. The interface is async-by-default so the swap is a no-op for callers.
 */
type StoreClass = Type<IOtpStore>;
type GeneratorClass = Type<IOtpGenerator>;

const STORE_REGISTRY: Partial<Record<OtpStoreMode, StoreClass>> = {
  'in-memory': InMemoryOtpStore,
  // redis: RedisOtpStore,
};

const GENERATOR_REGISTRY: Record<OtpGeneratorMode, GeneratorClass> = {
  'numeric-6': Numeric6Generator,
  'numeric-4': Numeric4Generator,
};

/**
 * OtpModule — global so any feature can inject OtpService directly.
 * Kept @Global because OTPs are cross-cutting (auth, future agency-doc-2FA,
 * future admin elevation flows).
 */
@Global()
@Module({})
export class OtpModule {
  static forRoot(): DynamicModule {
    const storeMode = (process.env.OTP_STORE_MODE || 'in-memory') as OtpStoreMode;
    const StoreClass = STORE_REGISTRY[storeMode];
    if (!StoreClass) {
      throw new Error(
        `OtpModule: no store registered for OTP_STORE_MODE="${storeMode}". ` +
          `Supported: ${Object.keys(STORE_REGISTRY).join(', ')}.`,
      );
    }

    const generatorMode = (process.env.OTP_GENERATOR_MODE || 'numeric-6') as OtpGeneratorMode;
    const GeneratorClass = GENERATOR_REGISTRY[generatorMode];
    if (!GeneratorClass) {
      throw new Error(
        `OtpModule: no generator registered for OTP_GENERATOR_MODE="${generatorMode}". ` +
          `Supported: ${Object.keys(GENERATOR_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      StoreClass,
      GeneratorClass,
      OtpService,
      { provide: OTP_STORE, useExisting: StoreClass },
      { provide: OTP_GENERATOR, useExisting: GeneratorClass },
    ];

    return {
      module: OtpModule,
      providers,
      exports: [OtpService, OTP_STORE, OTP_GENERATOR],
    };
  }

  static register(): DynamicModule {
    return OtpModule.forRoot();
  }
}
