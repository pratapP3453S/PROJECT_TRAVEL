import { Inject, Injectable, Logger } from '@nestjs/common';
import { Post } from '@prisma/client';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import {
  FEED_RANKING_STRATEGY,
  HASHTAG_EXTRACTOR,
  POST_VISIBILITY_POLICY,
} from '../constants/post.constants';
import { CreatePostDto } from '../dto/create-post.dto';
import { UpdatePostDto } from '../dto/update-post.dto';
import { IFeedRanking } from '../interfaces/feed-ranking.interface';
import { IHashtagExtractor } from '../interfaces/hashtag-extractor.interface';
import {
  IPostVisibilityPolicy,
  PostViewerContext,
} from '../interfaces/post-visibility-policy.interface';
import { PostRepository } from '../post.repository';

/**
 * PostService — business logic for the Post entity.
 *
 * Responsibility:
 *  Owns post lifecycle (create / read / update / soft-delete) and feed
 *  composition. Delegates orthogonal concerns to strategies:
 *
 *   • IHashtagExtractor       → derives the canonical hashtag list
 *   • IPostVisibilityPolicy   → decides which posts a viewer may see
 *   • IFeedRanking            → builds the SQL `ORDER BY` clause
 *
 *  Like and comment lifecycles live in their own services
 *  (LikeService, CommentService) so this class has a single reason to change:
 *  rules around the post itself.
 *
 * Used by: PostController, ReviewService (none currently — reserved).
 */
@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);

  constructor(
    private readonly postRepository: PostRepository,
    @Inject(HASHTAG_EXTRACTOR) private readonly hashtagExtractor: IHashtagExtractor,
    @Inject(POST_VISIBILITY_POLICY) private readonly visibilityPolicy: IPostVisibilityPolicy,
    @Inject(FEED_RANKING_STRATEGY) private readonly feedRanking: IFeedRanking,
  ) {}

  /**
   * Creates a new post under `authorId`.
   *
   * Flow:
   *  1. IHashtagExtractor.extract(content, dto.hashtags)
   *      → bounded, normalised, deduplicated tag list.
   *  2. PostRepository.createPost(authorId, body, tags) atomically inserts the
   *     row and the hashtag joins inside one Prisma transaction.
   */
  async create(authorId: string, dto: CreatePostDto): Promise<Post> {
    const tags = this.hashtagExtractor.extract(dto.content, dto.hashtags);
    const post = await this.postRepository.createPost(
      authorId,
      {
        content: dto.content,
        images: dto.images ?? [],
        location: dto.location ?? null,
        visibility: dto.visibility ?? 'PUBLIC',
      },
      tags,
    );
    this.logger.log(`Post created: ${post.id} (author=${authorId})`);
    return post;
  }

  /**
   * Updates a post owned by `userId`. If `content` or `hashtags` change, the
   * tag set is recomputed and replaced atomically.
   */
  async update(postId: string, userId: string, dto: UpdatePostDto): Promise<Post> {
    const post = await this.requireById(postId);
    if (post.authorId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }

    const tags =
      dto.content !== undefined || dto.hashtags !== undefined
        ? this.hashtagExtractor.extract(dto.content ?? post.content, dto.hashtags)
        : undefined;

    return this.postRepository.updatePost(
      postId,
      {
        content: dto.content,
        images: dto.images,
        location: dto.location,
        visibility: dto.visibility,
      },
      tags,
    );
  }

  async remove(postId: string, userId: string): Promise<void> {
    const post = await this.requireById(postId);
    if (post.authorId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    await this.postRepository.softDelete(postId);
  }

  /**
   * Detail fetch with viewer-aware visibility check.
   * Throws POST_NOT_FOUND for both "absent" and "not visible" so we don't
   * leak the existence of private posts to non-owners.
   */
  async findByIdForViewer(postId: string, viewer: PostViewerContext): Promise<Post> {
    const post = await this.postRepository.findActivePostById(postId);
    if (!post) throw ApiError.fromDefinition(Errors.POST_NOT_FOUND);
    if (!this.visibilityPolicy.canView(post, viewer)) {
      throw ApiError.fromDefinition(Errors.POST_NOT_FOUND);
    }
    return post;
  }

  /** Public feed (with optional hashtag filter). */
  feed(query: PaginationDto, viewer: PostViewerContext, filters: { hashtag?: string } = {}) {
    return this.postRepository.findFeed(
      query,
      {
        hashtag: filters.hashtag,
        visibilities: this.visibilityPolicy.allowedVisibilitiesForList(viewer),
      },
      this.feedRanking.orderBy(),
    );
  }

  /** Posts from accounts the viewer follows. */
  timeline(viewerId: string, query: PaginationDto) {
    return this.postRepository.findFeed(
      query,
      {
        followerOf: viewerId,
        visibilities: this.visibilityPolicy.allowedVisibilitiesForList({ viewerId }),
      },
      this.feedRanking.orderBy(),
    );
  }

  /** Author profile feed. */
  byAuthor(authorId: string, query: PaginationDto, viewer: PostViewerContext) {
    return this.postRepository.findFeed(
      query,
      {
        authorId,
        visibilities: this.visibilityPolicy.allowedVisibilitiesForList(viewer),
      },
      this.feedRanking.orderBy(),
    );
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  /** Throws POST_NOT_FOUND when the row is absent or soft-deleted. */
  async requireById(postId: string): Promise<Post> {
    const post = await this.postRepository.findActivePostById(postId);
    if (!post) throw ApiError.fromDefinition(Errors.POST_NOT_FOUND);
    return post;
  }
}
