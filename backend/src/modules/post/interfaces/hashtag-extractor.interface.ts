/**
 * IHashtagExtractor — pulls hashtags out of post content (and merges any
 * explicitly-provided list).
 *
 * Why a strategy?
 *  Today the implementation is a regex; tomorrow we may want NLP-based topic
 *  extraction, multilingual normalisation, or trie-backed canonicalisation
 *  against a curated tag taxonomy. Concentrating extraction in a strategy
 *  lets PostService stay agnostic.
 *
 * Contract:
 *  - Output is normalised: lower-case, leading `#` stripped, deduplicated.
 *  - Output is bounded by POST_DEFAULTS.MAX_HASHTAGS_PER_POST.
 *  - Output never includes empty strings.
 *  - Method is pure (no I/O, no DB).
 */
export interface IHashtagExtractor {
  /**
   * Returns the canonical, deduplicated, length-bounded list of hashtags for
   * a post. Always combines:
   *   • tags found inline in `content` via the extractor's discovery rules
   *   • any explicit `extra` list (e.g. supplied via DTO)
   */
  extract(content: string, extra?: string[]): string[];
}
