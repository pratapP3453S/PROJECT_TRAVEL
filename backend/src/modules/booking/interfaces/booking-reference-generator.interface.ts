/**
 * IBookingReferenceGenerator — produces the human-friendly booking code.
 *
 * Why a strategy?
 *  Today: random hex `TRP-XXXXXX` (~16M space; collisions caught by DB
 *  unique constraint and surfaced as 5xx — extremely unlikely at MVP scale).
 *  Tomorrow: monotonically-increasing per-day prefix (`TRP-260510-0142`),
 *  agency-prefixed (`HML-…`), Luhn-checksummed, etc.
 *
 *  The reference is the user-facing identifier for support tickets and
 *  receipts — controlling its shape is a product decision.
 */
export interface IBookingReferenceGenerator {
  /** Pure function — no DB access. Uniqueness is enforced by the schema. */
  generate(): string;
}
