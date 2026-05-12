import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Booking, BookingStatus, Prisma } from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { WalletQueue } from '../../jobs/queues/wallet.queue';
import { AgencyService } from '../agency/agency.service';
import { PACKAGE_PRICING_POLICY } from '../package/constants/package.constants';
import { IPricingPolicy } from '../package/interfaces/pricing-policy.interface';
import { PackageService } from '../package/package.service';
import { PackageRepository } from '../package/package.repository';
import { SubscriptionService } from '../subscription/subscription.service';
import {
  BOOKING_DEFAULTS,
  BOOKING_REFERENCE_GENERATOR,
  BOOKING_STATUS_MACHINE,
} from './constants/booking.constants';
import { CreateBookingDto } from './dto/create-booking.dto';
import {
  BookingActor,
  IBookingStatusMachine,
} from './interfaces/booking-status-machine.interface';
import { IBookingReferenceGenerator } from './interfaces/booking-reference-generator.interface';
import {
  BookingWithRelations,
  PublicBooking,
  toPublicBooking,
} from './interfaces/booking.interface';
import { BookingRepository } from './booking.repository';

/**
 * BookingService — orchestrates the traveler ↔ agency booking lifecycle.
 *
 * Responsibility:
 *  Owns the booking write path (create / cancel / status transition) plus
 *  scoped reads. Delegates orthogonal concerns to strategies:
 *
 *   • IBookingStatusMachine       → which transitions are legal for which actor
 *   • IBookingReferenceGenerator  → human-friendly reference shape
 *   • IPricingPolicy (from Package) → total amount computation at booking time
 *
 *  The price is **snapshotted** at booking time so later package edits do not
 *  retroactively change a contracted amount.
 *
 * Used by: BookingController.
 */
@Injectable()
export class BookingService {
  private readonly logger = new Logger(BookingService.name);

  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly packageService: PackageService,
    private readonly packageRepository: PackageRepository,
    private readonly agencyService: AgencyService,
    @Inject(BOOKING_STATUS_MACHINE)
    private readonly statusMachine: IBookingStatusMachine,
    @Inject(BOOKING_REFERENCE_GENERATOR)
    private readonly referenceGenerator: IBookingReferenceGenerator,
    @Inject(PACKAGE_PRICING_POLICY) private readonly pricingPolicy: IPricingPolicy,
    /**
     * Optional so unit tests can construct without booting the queue infra.
     * In production this is always present.
     */
    @Optional() private readonly walletQueue?: WalletQueue,
    @Optional() private readonly subscriptionService?: SubscriptionService,
  ) {}

  /**
   * Creates a new booking for `travelerId`.
   *
   * Flow:
   *  1. Resolve the package — must exist and be PUBLISHED (else 409
   *     PACKAGE_NOT_PUBLISHED so we never accept bookings against drafts).
   *  2. Compute the contracted total via IPricingPolicy.computeTotal({
   *     unitPrice, groupSize, travelDate, customizations }).
   *     The package layer owns the math; we only supply the context.
   *  3. Generate a unique reference via IBookingReferenceGenerator.
   *  4. Persist with the snapshotted total + initial status from the machine.
   *  5. Bump packages.bookingCount (denormalised counter).
   *
   * Throws:
   *  - ApiError [404] PACKAGE_NOT_FOUND      — package absent or soft-deleted
   *  - ApiError [409] PACKAGE_NOT_PUBLISHED  — package status ≠ PUBLISHED
   */
  async create(travelerId: string, dto: CreateBookingDto): Promise<Booking> {
    const pkg = await this.packageService.findById(dto.packageId);
    if (pkg.status !== 'PUBLISHED') {
      throw ApiError.fromDefinition(Errors.PACKAGE_NOT_PUBLISHED);
    }

    const totalAmount = this.pricingPolicy.computeTotal({
      unitPrice: new Prisma.Decimal(pkg.price),
      groupSize: dto.groupSize,
      travelDate: new Date(dto.travelDate),
      customizations: (dto.customizations ?? null) as Record<string, unknown> | null,
    });

    const booking = await this.bookingRepository.create({
      packageId: dto.packageId,
      travelerId,
      reference: this.referenceGenerator.generate(),
      status: this.statusMachine.initialStatus(),
      travelDate: new Date(dto.travelDate),
      groupSize: dto.groupSize,
      totalAmount,
      currency: BOOKING_DEFAULTS.DEFAULT_CURRENCY,
      customizations: (dto.customizations ?? null) as never,
      notes: dto.notes,
    } as never);

    await this.packageRepository.incrementBookingCount(dto.packageId);
    this.logger.log(
      `Booking ${booking.reference} created (traveler=${travelerId}, pkg=${dto.packageId})`,
    );
    return booking;
  }

  /**
   * Strict id lookup; throws BOOKING_NOT_FOUND.
   * Used internally and by callers that already know they can see the row.
   */
  async findById(id: string): Promise<BookingWithRelations> {
    const booking = await this.bookingRepository.findActiveById(id);
    if (!booking) throw ApiError.fromDefinition(Errors.BOOKING_NOT_FOUND);
    return booking;
  }

  /**
   * Detail fetch with viewer-aware authorisation.
   *  - Travelers can read their own bookings.
   *  - Agency owners can read bookings against their packages.
   *  - Anyone else gets 403.
   */
  async getForUser(id: string, userId: string, isAgency: boolean): Promise<BookingWithRelations> {
    const booking = await this.findById(id);

    if (isAgency) {
      const agency = await this.agencyService.findByOwner(userId);
      const pkg = await this.packageService.findById(booking.packageId);
      if (pkg.agencyId !== agency.id) {
        throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
      }
    } else if (booking.travelerId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }

    return booking;
  }

  listMine(travelerId: string, query: PaginationDto) {
    return this.bookingRepository.findForTraveler(travelerId, query);
  }

  async listForAgencyOwner(ownerId: string, query: PaginationDto) {
    const agency = await this.agencyService.findByOwner(ownerId);
    return this.bookingRepository.findForAgency(agency.id, query);
  }

  /** Traveler-driven cancellation. */
  async cancel(id: string, travelerId: string): Promise<Booking> {
    const booking = await this.findById(id);
    if (booking.travelerId !== travelerId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    return this.transition(booking, BookingStatus.CANCELLED, 'TRAVELER');
  }

  /** Agency-driven status progression. */
  async setStatusAsAgency(
    id: string,
    ownerId: string,
    next: BookingStatus,
  ): Promise<Booking> {
    const booking = await this.findById(id);
    const agency = await this.agencyService.findByOwner(ownerId);
    const pkg = await this.packageService.findById(booking.packageId);
    if (pkg.agencyId !== agency.id) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    return this.transition(booking, next, 'AGENCY');
  }

  /** Public mapper — single source of truth for the wire shape. */
  toPublic(b: BookingWithRelations): PublicBooking {
    return toPublicBooking(b);
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private async transition(
    booking: BookingWithRelations,
    next: BookingStatus,
    actor: BookingActor,
  ): Promise<Booking> {
    if (!this.statusMachine.canTransition(actor, booking.status, next)) {
      throw ApiError.fromDefinition(
        actor === 'TRAVELER' && next === BookingStatus.CANCELLED
          ? Errors.BOOKING_NOT_CANCELLABLE
          : Errors.BOOKING_INVALID_STATUS_TRANSITION,
        {
          details: `${actor} cannot move booking from ${booking.status} to ${next}.`,
        },
      );
    }
    const updated = await this.bookingRepository.update(booking.id, { status: next } as never);

    // Side-effect: when a booking moves to COMPLETED, enqueue the wallet
    // payout. The wallet processor credits agency + platform wallets in one
    // job (idempotent on bookingId, so retries don't double-credit).
    if (
      next === BookingStatus.COMPLETED &&
      booking.status !== BookingStatus.COMPLETED &&
      this.walletQueue &&
      this.subscriptionService
    ) {
      const pkg = await this.packageService.findById(booking.packageId);
      const plan = await this.subscriptionService.resolveActivePlan(pkg.agencyId);
      // Compute platform fee from the active plan's commission %, falling
      // back to 10% if the agency somehow lacks a plan at completion time.
      const commissionPercent = plan ? Number(plan.commissionPercent.toString()) : 10;
      const flatFee = plan ? Number(plan.platformFeeFlat.toString()) : 0;
      const gross = Number(booking.totalAmount.toString());
      const platformFee = +(gross * (commissionPercent / 100) + flatFee).toFixed(2);

      await this.walletQueue.enqueueBookingPayout({
        bookingId: booking.id,
        agencyId: pkg.agencyId,
        grossAmount: gross,
        platformFee,
        currency: booking.currency,
      });
      this.logger.log(
        `Booking COMPLETED → payout queued booking=${booking.id} gross=${gross} fee=${platformFee}`,
      );
    }
    return updated;
  }
}
