/**
 * ISlugGenerator — produces a URL-safe slug from a human display name.
 *
 * Extracted as a strategy so the slug rules (case, separator, transliteration,
 * collision suffixing) can evolve without touching AgencyService. The generator
 * receives a candidate-uniqueness probe so it can append a numeric suffix when
 * the base slug is taken.
 */
export interface ISlugGenerator {
  /**
   * Produce a slug for `name`. The supplied `isTaken` predicate is awaited
   * with each candidate; the first candidate that returns false is returned.
   *
   * Implementations MUST throw if they cannot produce a unique slug within
   * their configured retry budget — the service relies on a thrown error to
   * surface a deterministic ConflictError to the client.
   */
  generate(name: string, isTaken: (candidate: string) => Promise<boolean>): Promise<string>;
}
