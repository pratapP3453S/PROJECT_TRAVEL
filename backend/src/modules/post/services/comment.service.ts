import { Injectable, Logger } from '@nestjs/common';
import { Comment } from '@prisma/client';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { PostRepository } from '../post.repository';
import { PostService } from './post.service';

/**
 * CommentService — owns the comment lifecycle.
 *
 * Split out of PostService so post-management rules (visibility, hashtags,
 * feed) and comment rules (nesting, ownership) evolve independently.
 *
 * Nesting rule:
 *  Replies form a one-level hierarchy in the wire shape — a reply MUST point
 *  at a top-level comment on the same post (the repository load + parentId
 *  cross-check enforces this). We deliberately do not surface deeper nesting
 *  in the API; clients render replies inline under their parent.
 *
 * Counter consistency: commentCount is updated in the same Prisma transaction
 * as the comment write/delete inside PostRepository.
 *
 * Used by: PostController (`POST/GET/DELETE /posts/:id/comments`).
 */
@Injectable()
export class CommentService {
  private readonly logger = new Logger(CommentService.name);

  constructor(
    private readonly postRepository: PostRepository,
    private readonly postService: PostService,
  ) {}

  async addComment(
    postId: string,
    authorId: string,
    content: string,
    parentId?: string,
  ): Promise<Comment> {
    await this.postService.requireById(postId);

    if (parentId) {
      const parent = await this.postRepository.findActiveCommentById(parentId);
      if (!parent || parent.postId !== postId) {
        // Cross-post replies are rejected as a missing parent rather than a
        // 400 — the parent simply does not exist *for this post*.
        throw ApiError.fromDefinition(Errors.COMMENT_NOT_FOUND);
      }
    }
    const comment = await this.postRepository.createComment(postId, authorId, content, parentId);
    this.logger.log(`Comment: ${authorId} → post=${postId} (parent=${parentId ?? 'root'})`);
    return comment;
  }

  list(postId: string, query: PaginationDto) {
    return this.postService.requireById(postId).then(() =>
      this.postRepository.findCommentsForPost(postId, query),
    );
  }

  async remove(commentId: string, userId: string): Promise<void> {
    const comment = await this.postRepository.findActiveCommentById(commentId);
    if (!comment) throw ApiError.fromDefinition(Errors.COMMENT_NOT_FOUND);
    if (comment.authorId !== userId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    await this.postRepository.deleteComment(commentId, comment.postId);
  }
}
