import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IFeedRanking } from '../interfaces/feed-ranking.interface';

/**
 * ChronologicalFeedRanking — default IFeedRanking.
 *
 * Reverse chronological: newest first, with `id` as the tie-breaker so that
 * keyset / offset pagination is stable when many posts share the same
 * `createdAt` second (common for batch imports and tests).
 */
@Injectable()
export class ChronologicalFeedRanking implements IFeedRanking {
  orderBy(): Prisma.PostOrderByWithRelationInput[] {
    return [{ createdAt: 'desc' }, { id: 'desc' }];
  }
}
