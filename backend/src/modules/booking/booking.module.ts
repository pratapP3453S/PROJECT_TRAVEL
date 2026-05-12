import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { JobsModule } from '../../jobs/jobs.module';
import { AgencyModule } from '../agency/agency.module';
import { PackageModule } from '../package/package.module';
import { SubscriptionModule } from '../subscription/subscription.module';
import {
  BOOKING_REFERENCE_GENERATOR,
  BOOKING_STATUS_MACHINE,
  BookingReferenceMode,
  BookingStatusMachineMode,
} from './constants/booking.constants';
import { BookingController } from './booking.controller';
import { BookingRepository } from './booking.repository';
import { BookingService } from './booking.service';
import { IBookingReferenceGenerator } from './interfaces/booking-reference-generator.interface';
import { IBookingStatusMachine } from './interfaces/booking-status-machine.interface';
import { RandomHexReferenceGenerator } from './strategies/random-hex-reference.generator';
import { StandardBookingStatusMachine } from './strategies/standard-booking-status.machine';

/**
 * Booking strategy registries — the OCP extension surface.
 *
 *   • BOOKING_STATUS_MODE      → standard (default)
 *   • BOOKING_REFERENCE_MODE   → random-hex (default)
 *
 * Adding a variant on either axis is a class + a registry entry — never a
 * service edit. Pricing comes from `PACKAGE_PRICING_POLICY` exported by
 * PackageModule, so booking totals automatically pick up any new pricing
 * model added there.
 */
type StatusMachineClass = Type<IBookingStatusMachine>;
type ReferenceGeneratorClass = Type<IBookingReferenceGenerator>;

const STATUS_MACHINE_REGISTRY: Record<BookingStatusMachineMode, StatusMachineClass> = {
  standard: StandardBookingStatusMachine,
};

const REFERENCE_REGISTRY: Record<BookingReferenceMode, ReferenceGeneratorClass> = {
  'random-hex': RandomHexReferenceGenerator,
};

@Module({})
export class BookingModule {
  static forRoot(): DynamicModule {
    const StatusClass = pick(
      STATUS_MACHINE_REGISTRY,
      (process.env.BOOKING_STATUS_MODE || 'standard') as BookingStatusMachineMode,
      'BOOKING_STATUS_MODE',
    );
    const ReferenceClass = pick(
      REFERENCE_REGISTRY,
      (process.env.BOOKING_REFERENCE_MODE || 'random-hex') as BookingReferenceMode,
      'BOOKING_REFERENCE_MODE',
    );

    const providers: Provider[] = [
      BookingRepository,
      BookingService,
      StatusClass,
      ReferenceClass,
      { provide: BOOKING_STATUS_MACHINE, useExisting: StatusClass },
      { provide: BOOKING_REFERENCE_GENERATOR, useExisting: ReferenceClass },
    ];

    return {
      module: BookingModule,
      imports: [
        AgencyModule.forRoot(),
        PackageModule.forRoot(),
        SubscriptionModule.forRoot(),
        JobsModule, // exports WalletQueue for the COMPLETED → payout enqueue
      ],
      controllers: [BookingController],
      providers,
      exports: [BookingService, BookingRepository],
    };
  }

  static register(): DynamicModule {
    return BookingModule.forRoot();
  }
}

function pick<K extends string, T>(registry: Record<K, T>, key: K, envName: string): T {
  const found = registry[key];
  if (!found) {
    throw new Error(
      `BookingModule: no implementation registered for ${envName}="${key}". ` +
        `Supported: ${Object.keys(registry).join(', ')}.`,
    );
  }
  return found;
}
