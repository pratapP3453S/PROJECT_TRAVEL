import { Injectable } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import {
  BookingActor,
  IBookingStatusMachine,
} from '../interfaces/booking-status-machine.interface';

/**
 * StandardBookingStatusMachine — default IBookingStatusMachine.
 *
 * Lifecycle (per actor):
 *
 *   TRAVELER:
 *     PENDING   → CANCELLED
 *     CONFIRMED → CANCELLED
 *
 *   AGENCY:
 *     PENDING   → CONFIRMED | CANCELLED
 *     CONFIRMED → COMPLETED | CANCELLED
 *
 *   ADMIN:
 *     CANCELLED → REFUNDED
 *     COMPLETED → REFUNDED
 *
 * REFUNDED is terminal. Any other transition is rejected.
 *
 * Read this table top-down before changing it: each cell encodes a real
 * support workflow. Loosening a rule is rarely safe without a coordinated
 * UI change because the dashboard renders only the cells declared here.
 */
@Injectable()
export class StandardBookingStatusMachine implements IBookingStatusMachine {
  private static readonly TABLE: Record<
    BookingActor,
    Partial<Record<BookingStatus, BookingStatus[]>>
  > = {
    TRAVELER: {
      PENDING: [BookingStatus.CANCELLED],
      CONFIRMED: [BookingStatus.CANCELLED],
    },
    AGENCY: {
      PENDING: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
      CONFIRMED: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
    },
    ADMIN: {
      CANCELLED: [BookingStatus.REFUNDED],
      COMPLETED: [BookingStatus.REFUNDED],
    },
  };

  initialStatus(): BookingStatus {
    return BookingStatus.PENDING;
  }

  canTransition(actor: BookingActor, from: BookingStatus, to: BookingStatus): boolean {
    if (from === to) return false;
    return this.successors(actor, from).includes(to);
  }

  successors(actor: BookingActor, from: BookingStatus): BookingStatus[] {
    return StandardBookingStatusMachine.TABLE[actor]?.[from] ?? [];
  }
}
