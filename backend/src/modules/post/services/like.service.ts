import { Injectable, Logger } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { PostRepository } from '../post.repository';
import { PostService } from './post.service';

/**
 * LikeService — owns the like / unlike lifecycle for posts.
 *
 * Split out of PostService so the hot like/unlike write path has a single
 * collaborator and the post-management path is not coupled to like rules.
 *
 * Counter consistency: the increment / decrement is co-located with the join-
 * row mutation in PostRepository.likePost / unlikePost (single Prisma
 * transaction). This service contributes only the existence checks and the
 * idempotency guard.
 *
 * Used by: PostController (`POST/DELETE /posts/:id/like`).
 */
@Injectable()
export class LikeService {
  private readonly logger = new Logger(LikeService.name);

  constructor(
    private readonly postRepository: PostRepository,
    private readonly postService: PostService,
  ) {}

  /**
   * Idempotency guard: a duplicate like is rejected as `POST_ALREADY_LIKED`
   * (409). Clients that retry on 5xx can treat 409 as success.
   */
  async like(postId: string, userId: string): Promise<void> {
    await this.postService.requireById(postId);
    if (await this.postRepository.findLike(postId, userId)) {
      throw ApiError.fromDefinition(Errors.POST_ALREADY_LIKED);
    }
    await this.postRepository.likePost(postId, userId);
    this.logger.log(`Like: ${userId} → post=${postId}`);
  }

  async unlike(postId: string, userId: string): Promise<void> {
    await this.postService.requireById(postId);
    if (!(await this.postRepository.findLike(postId, userId))) {
      throw ApiError.fromDefinition(Errors.POST_NOT_LIKED);
    }
    await this.postRepository.unlikePost(postId, userId);
    this.logger.log(`Unlike: ${userId} ✕ post=${postId}`);
  }
}
