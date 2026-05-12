/**
 * Booking module — DI tokens and feature constants.
 *
 * Three strategies are exposed via symbol-keyed tokens so each can be
 * swapped through BookingModule.forRoot() without touching consumers.
 */
export const BOOKING_STATUS_MACHINE = Symbol('BOOKING_STATUS_MACHINE');
export const BOOKING_REFERENCE_GENERATOR = Symbol('BOOKING_REFERENCE_GENERATOR');

export type BookingStatusMachineMode = 'standard';
export type BookingReferenceMode = 'random-hex';

export const BOOKING_DEFAULTS = {
  /** Currency code persisted on every booking row (ISO 4217). */
  DEFAULT_CURRENCY: 'INR',
  /** Bytes of randomness in the human-friendly reference (`TRP-XXXXXX`). */
  REFERENCE_BYTES: 3,
  /** Default page size for booking list endpoints. */
  DEFAULT_LIMIT: 10,
} as const;
