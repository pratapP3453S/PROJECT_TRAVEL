import { Review, ReviewTarget } from '@prisma/client';

/**
 * review.interface — wire shapes returned by the Review module.
 *
 * The mapper is the single source of truth — never serialise the raw Prisma
 * row, because internal columns (timestamps, deletedAt) would leak.
 */
export interface ReviewAuthorMini {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  avatar: string | null;
}

export interface PublicReview {
  id: string;
  authorId: string;
  targetType: ReviewTarget;
  targetId: string;
  rating: number;
  title: string | null;
  content: string;
  createdAt: Date;
  updatedAt: Date;
  author?: ReviewAuthorMini;
}

export type ReviewWithAuthor = Review & { author?: ReviewAuthorMini };

export function toPublicReview(r: ReviewWithAuthor): PublicReview {
  return {
    id: r.id,
    authorId: r.authorId,
    targetType: r.targetType,
    targetId: r.targetId,
    rating: r.rating,
    title: r.title,
    content: r.content,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    author: r.author,
  };
}

/** Snapshot computed by IRatingAggregator and persisted on the target row. */
export interface RatingSummary {
  ratingAverage: number;
  ratingCount: number;
}
