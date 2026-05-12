import { Injectable } from '@nestjs/common';
import { Comment, Like, Post, Prisma, PostVisibility } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  BaseRepository,
  PaginatedFindResult,
} from '../../database/repositories/base.repository';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ApiResponse } from '../../common/responses/api.response';
import { POST_DEFAULTS } from './constants/post.constants';

/**
 * AUTHOR_SELECT — single source of truth for the user mini-profile we attach
 * to every post / comment read. Defining it once prevents the password /
 * refreshToken from leaking the day someone copies a relation include without
 * a `select`.
 */
const AUTHOR_SELECT: Prisma.UserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  avatar: true,
};

/**
 * PostRepository — Prisma data access for posts, comments, likes, hashtags.
 *
 * Responsibility: encapsulates every Prisma call related to the post graph.
 * Counter maintenance (likeCount, commentCount) is co-located with the
 * mutation so the increment runs in the same `$transaction` as the join-row
 * insert — the pair never drifts unless a transaction is half-applied.
 *
 * Inherits BaseRepository<Post> for generic helpers (findManyPaginated,
 * softDelete, exists). The base `findById()` does NOT filter `deletedAt`;
 * use `findActivePostById()` for live-record reads.
 *
 * Used by: PostService, CommentService, LikeService.
 */
@Injectable()
export class PostRepository extends BaseRepository<Post> {
  protected readonly modelName = 'post';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  // ─── Posts ──────────────────────────────────────────────────────────────

  /** Creates a Post and links its hashtags atomically. */
  async createPost(
    authorId: string,
    data: Pick<Post, 'content' | 'images' | 'location' | 'visibility'>,
    hashtags: string[],
  ): Promise<Post> {
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          authorId,
          content: data.content,
          images: data.images ?? [],
          location: data.location,
          visibility: data.visibility,
        },
      });
      await this.attachHashtags(tx, post.id, hashtags);
      return post;
    });
  }

  /** Updates a Post and replaces its hashtag set atomically (when supplied). */
  async updatePost(
    postId: string,
    data: Partial<Pick<Post, 'content' | 'images' | 'location' | 'visibility'>>,
    hashtags?: string[],
  ): Promise<Post> {
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.update({ where: { id: postId }, data });
      if (hashtags) {
        await tx.postHashtag.deleteMany({ where: { postId } });
        await this.attachHashtags(tx, postId, hashtags);
      }
      return post;
    });
  }

  async findActivePostById(postId: string): Promise<Post | null> {
    return this.prisma.post.findFirst({
      where: { id: postId, deletedAt: null },
      include: {
        author: { select: AUTHOR_SELECT },
        hashtags: { include: { hashtag: true } },
      },
    });
  }

  /**
   * Paginated feed read — pushes visibility, hashtag, author, and following
   * filters down to SQL. The visibility set is supplied by the caller so
   * IPostVisibilityPolicy stays the only place that interprets the rules.
   */
  async findFeed(
    query: PaginationDto,
    filters: {
      authorId?: string;
      hashtag?: string;
      followerOf?: string;
      visibilities: PostVisibility[];
    },
    orderBy: Prisma.PostOrderByWithRelationInput | Prisma.PostOrderByWithRelationInput[],
  ): Promise<PaginatedFindResult<Post>> {
    const { page = 1, limit = POST_DEFAULTS.DEFAULT_FEED_LIMIT } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.PostWhereInput = {
      deletedAt: null,
      visibility: { in: filters.visibilities },
    };
    if (filters.authorId) where.authorId = filters.authorId;
    if (filters.hashtag)
      where.hashtags = { some: { hashtag: { tag: filters.hashtag.toLowerCase() } } };
    if (filters.followerOf) {
      where.author = { followers: { some: { followerId: filters.followerOf } } };
    }

    const [items, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          author: { select: AUTHOR_SELECT },
          hashtags: { include: { hashtag: true } },
        },
      }),
      this.prisma.post.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }

  // ─── Likes ──────────────────────────────────────────────────────────────

  async findLike(postId: string, userId: string): Promise<Like | null> {
    return this.prisma.like.findUnique({
      where: { postId_userId: { postId, userId } },
    });
  }

  async likePost(postId: string, userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.like.create({ data: { postId, userId } }),
      this.prisma.post.update({
        where: { id: postId },
        data: { likeCount: { increment: 1 } },
      }),
    ]);
  }

  async unlikePost(postId: string, userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.like.delete({ where: { postId_userId: { postId, userId } } }),
      this.prisma.post.update({
        where: { id: postId },
        data: { likeCount: { decrement: 1 } },
      }),
    ]);
  }

  // ─── Comments ───────────────────────────────────────────────────────────

  async createComment(
    postId: string,
    authorId: string,
    content: string,
    parentId?: string,
  ): Promise<Comment> {
    const [comment] = await this.prisma.$transaction([
      this.prisma.comment.create({ data: { postId, authorId, content, parentId } }),
      this.prisma.post.update({
        where: { id: postId },
        data: { commentCount: { increment: 1 } },
      }),
    ]);
    return comment;
  }

  async deleteComment(commentId: string, postId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.comment.update({
        where: { id: commentId },
        data: { deletedAt: new Date() },
      }),
      this.prisma.post.update({
        where: { id: postId },
        data: { commentCount: { decrement: 1 } },
      }),
    ]);
  }

  async findActiveCommentById(commentId: string): Promise<Comment | null> {
    return this.prisma.comment.findFirst({ where: { id: commentId, deletedAt: null } });
  }

  async findCommentsForPost(
    postId: string,
    query: PaginationDto,
  ): Promise<PaginatedFindResult<Comment>> {
    const { page = 1, limit = POST_DEFAULTS.DEFAULT_COMMENTS_LIMIT } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.CommentWhereInput = { postId, deletedAt: null, parentId: null };

    const [items, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: AUTHOR_SELECT },
          replies: {
            where: { deletedAt: null },
            include: { author: { select: AUTHOR_SELECT } },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      this.prisma.comment.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }

  // ─── Hashtags (private) ─────────────────────────────────────────────────

  /**
   * Upserts each tag into the Hashtag table and creates the join row.
   * Runs inside the caller's transaction so partial state cannot leak.
   */
  private async attachHashtags(
    tx: Prisma.TransactionClient,
    postId: string,
    tags: string[],
  ): Promise<void> {
    if (!tags.length) return;
    await Promise.all(
      tags.map(async (tag) => {
        const hashtag = await tx.hashtag.upsert({
          where: { tag },
          update: {},
          create: { tag },
        });
        await tx.postHashtag.create({ data: { postId, hashtagId: hashtag.id } });
      }),
    );
  }
}
