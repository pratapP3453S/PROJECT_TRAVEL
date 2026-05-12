import { Prisma } from '@prisma/client';

/**
 * IFeedRanking — controls the ORDER BY clause used when building the public
 * feed and the per-author timeline.
 *
 * Why a strategy?
 *  Today the implementation is reverse-chronological. Tomorrow we may add:
 *   • Trending (likes/hour decay)
 *   • Personalised (engagement signals)
 *   • Sponsored-mixed (promoted posts interleaved by rule)
 *
 *  Confining the choice to an `orderBy` builder keeps the query path simple —
 *  the strategy never owns the where clause or pagination.
 */
export interface IFeedRanking {
  /**
   * Returns the Prisma `orderBy` value to attach to a feed query.
   * May be a single object or an array (for tie-breakers).
   */
  orderBy(): Prisma.PostOrderByWithRelationInput | Prisma.PostOrderByWithRelationInput[];
}
