import { BookingStatus } from '@prisma/client';

/**
 * Actor distinction matters for the transition table:
 *  • travelers may CANCEL their own bookings while still PENDING / CONFIRMED.
 *  • agencies may CONFIRM, COMPLETE, or CANCEL bookings against their packages.
 *  • admins may issue REFUNDED post-hoc (separate manual flow).
 */
export type BookingActor = 'TRAVELER' | 'AGENCY' | 'ADMIN';

/**
 * IBookingStatusMachine — encapsulates the booking lifecycle transition table.
 *
 * Why a strategy?
 *  Different deployments will adopt different operational regimes — for
 *  example, an "auto-confirm" mode (no PENDING phase), or a "two-step refund"
 *  flow that adds a REFUND_REQUESTED state. Concentrating the rules behind
 *  this interface lets BookingService stay agnostic to the table itself.
 *
 *  The interface is intentionally a *predicate* + a *successors* lookup so
 *  the service can:
 *   • throw a precise 409 when a transition is rejected,
 *   • surface the allowed next states (used by the agency dashboard).
 */
export interface IBookingStatusMachine {
  /** Initial state every newly-created booking starts in. */
  initialStatus(): BookingStatus;

  /**
   * Returns true ⇔ `actor` is allowed to transition `from` → `to`.
   * Implementations MUST treat `from === to` as `false` (a no-op is not a
   * legitimate transition; clients should not call setStatus to "set" an
   * unchanged status).
   */
  canTransition(actor: BookingActor, from: BookingStatus, to: BookingStatus): boolean;

  /** Surfaces the legal next states for a given (actor, current) — UI-friendly. */
  successors(actor: BookingActor, from: BookingStatus): BookingStatus[];
}
