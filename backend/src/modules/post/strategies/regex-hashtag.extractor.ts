import { Injectable } from '@nestjs/common';
import { POST_DEFAULTS } from '../constants/post.constants';
import { IHashtagExtractor } from '../interfaces/hashtag-extractor.interface';

/**
 * RegexHashtagExtractor — default IHashtagExtractor.
 *
 * Pattern:
 *   `#` followed by 2..40 characters from `[A-Za-z0-9_]`. Length bounds come
 *   from POST_DEFAULTS so they can be tuned without recompiling — but they
 *   are not env-driven (changing them mid-flight would silently change which
 *   tags are indexed and which are not).
 *
 * Output guarantees:
 *  - lower-case
 *  - leading `#` stripped
 *  - deduplicated (insertion order preserved)
 *  - bounded by POST_DEFAULTS.MAX_HASHTAGS_PER_POST
 */
@Injectable()
export class RegexHashtagExtractor implements IHashtagExtractor {
  private static readonly PATTERN = new RegExp(
    `#([a-zA-Z0-9_]{${POST_DEFAULTS.MIN_HASHTAG_LENGTH},${POST_DEFAULTS.MAX_HASHTAG_LENGTH}})`,
    'g',
  );

  extract(content: string, extra?: string[]): string[] {
    const fromBody = Array.from(content.matchAll(RegexHashtagExtractor.PATTERN), (m) => m[1]);
    const explicit = (extra ?? []).map((t) => t.replace(/^#/, ''));

    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of [...explicit, ...fromBody]) {
      const tag = raw.toLowerCase();
      if (
        tag.length < POST_DEFAULTS.MIN_HASHTAG_LENGTH ||
        tag.length > POST_DEFAULTS.MAX_HASHTAG_LENGTH ||
        seen.has(tag)
      ) {
        continue;
      }
      seen.add(tag);
      out.push(tag);
      if (out.length >= POST_DEFAULTS.MAX_HASHTAGS_PER_POST) break;
    }
    return out;
  }
}
