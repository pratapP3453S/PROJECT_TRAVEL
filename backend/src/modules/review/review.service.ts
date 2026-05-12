import { Inject, Injectable, Logger } from '@nestjs/common';
import { Review, ReviewTarget } from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { PaginationDto } from '../../common/dto/pagination.dto';
import {
  REVIEW_RATING_AGGREGATOR,
  REVIEW_TARGET_RESOLVERS,
} from './constants/review.constants';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { IRatingAggregator } from './interfaces/rating-aggregator.interface';
import { IReviewTargetResolver } from './interfaces/review-target-resolver.interface';
import { PublicReview, ReviewWithAuthor, toPublicReview } from './interfaces/review.interface';
import { ReviewRepository } from './review.repository';

/**
 * ReviewService — business logic for the polymorphic Review entity.
 *
 * Polymorphism via registry:
 *  Each reviewable entity declares an `IReviewTargetResolver` and registers
 *  itself in `REVIEW_TARGET_RESOLVERS`. The service routes by `ReviewTarget`
 *  enum value through `targetMap` (built once in the constructor).
 *
 *  Adding `TRIP_LEADER` reviews is then:
 *    1. add `TRIP_LEADER` to the Prisma `ReviewTarget` enum,
 *    2. write `TripLeaderTargetResolver`,
 *    3. add it to the multi-provider in ReviewModule.
 *  This service is unchanged.
 *
 * Why the rating snapshot lives here:
 *  After every write, the aggregator recomputes the (avg, count) summary and
 *  the resolver applies it back to the target row. List surfaces (package
 *  cards, agency cards) read the snapshot and never run an aggregate.
 *
 * Used by: ReviewController.
 */
@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  /** Discriminator → resolver lookup, built once at construction. */
  private readonly targetMap: Map<ReviewTarget, IReviewTargetResolver>;

  constructor(
    private readonly reviewRepository: ReviewRepository,
    @Inject(REVIEW_TARGET_RESOLVERS) resolvers: IReviewTargetResolver[],
    @Inject(REVIEW_RATING_AGGREGATOR) private readonly aggregator: IRatingAggregator,
  ) {
    this.targetMap = new Map(resolvers.map((r) => [r.target, r]));
  }

  /**
   * Creates a review by `authorId` against (targetType, targetId).
   *
   * Flow:
   *  1. Resolver lookup — throws REVIEW_TARGET_INVALID if no resolver is
   *     registered for `targetType` (defensive: should be unreachable when
   *     the DTO enum constraint is intact).
   *  2. Resolver.exists(targetId) → 400 REVIEW_TARGET_INVALID if absent.
   *  3. Duplicate guard — one review per (author, target).
   *  4. INSERT review.
   *  5. Recompute and persist the rating snapshot.
   */
  async create(authorId: string, dto: CreateReviewDto): Promise<Review> {
    const resolver = this.requireResolver(dto.targetType);
    if (!(await resolver.exists(dto.targetId))) {
      throw ApiError.fromDefinition(Errors.REVIEW_TARGET_INVALID);
    }
    if (await this.reviewRepository.findExisting(authorId, dto.targetType, dto.targetId)) {
      throw ApiError.fromDefinition(Errors.REVIEW_ALREADY_EXISTS);
    }

    const review = await this.reviewRepository.create({
      authorId,
      targetType: dto.targetType,
      targetId: dto.targetId,
      rating: dto.rating,
      title: dto.title,
      content: dto.content,
    } as never);

    await this.syncSummary(dto.targetType, dto.targetId);
    this.logger.log(
      `Review created by ${authorId} on ${dto.targetType}=${dto.targetId} (rating=${dto.rating})`,
    );
    return review;
  }

  async update(id: string, userId: string, dto: UpdateReviewDto): Promise<Review> {
    const review = await this.findById(id);
    if (review.authorId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }

    const updated = await this.reviewRepository.update(id, dto as never);
    await this.syncSummary(review.targetType, review.targetId);
    return updated;
  }

  async remove(id: string, userId: string): Promise<void> {
    const review = await this.findById(id);
    if (review.authorId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    await this.reviewRepository.softDelete(id);
    await this.syncSummary(review.targetType, review.targetId);
  }

  async findById(id: string): Promise<Review> {
    const review = await this.reviewRepository.findActiveById(id);
    if (!review) throw ApiError.fromDefinition(Errors.REVIEW_NOT_FOUND);
    return review;
  }

  list(targetType: ReviewTarget, targetId: string, query: PaginationDto) {
    return this.reviewRepository.listForTarget(targetType, targetId, query);
  }

  toPublic(r: ReviewWithAuthor): PublicReview {
    return toPublicReview(r);
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private requireResolver(targetType: ReviewTarget): IReviewTargetResolver {
    const resolver = this.targetMap.get(targetType);
    if (!resolver) {
      throw ApiError.fromDefinition(Errors.REVIEW_TARGET_INVALID, {
        details: `No resolver registered for ReviewTarget=${targetType}.`,
      });
    }
    return resolver;
  }

  /**
   * Recomputes the rating summary for (targetType, targetId) and asks the
   * matching resolver to persist it on the target row.
   */
  private async syncSummary(targetType: ReviewTarget, targetId: string): Promise<void> {
    const summary = await this.aggregator.aggregate(targetType, targetId);
    await this.requireResolver(targetType).applyRatingSummary(targetId, summary);
  }
}
