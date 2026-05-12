import { Injectable } from '@nestjs/common';
import { Follow } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BaseRepository } from '../../database/repositories/base.repository';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { ApiResponse } from '../../common/responses/api.response';

/**
 * FollowRepository — Prisma data access for the directed Follow edge.
 *
 * The `follows` table is a pure join: (followerId, followingId) is the unique
 * key. Reads are paginated and deliberately include the related user
 * mini-profile so the API layer doesn't N+1 itself fetching avatars.
 *
 * Inherits BaseRepository<Follow> for generic count / exists helpers.
 */
@Injectable()
export class FollowRepository extends BaseRepository<Follow> {
  protected readonly modelName = 'follow';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Returns the forward edge if it exists, else null. */
  async findEdge(followerId: string, followingId: string): Promise<Follow | null> {
    return this.prisma.follow.findUnique({
      where: { followerId_followingId: { followerId, followingId } },
    });
  }

  async createEdge(followerId: string, followingId: string): Promise<Follow> {
    return this.prisma.follow.create({ data: { followerId, followingId } });
  }

  async deleteEdge(followerId: string, followingId: string): Promise<void> {
    await this.prisma.follow.delete({
      where: { followerId_followingId: { followerId, followingId } },
    });
  }

  /** People who follow `userId`. */
  async listFollowers(userId: string, query: PaginationDto) {
    return this.paginateEdges('followingId', userId, query, 'follower');
  }

  /** People `userId` follows. */
  async listFollowing(userId: string, query: PaginationDto) {
    return this.paginateEdges('followerId', userId, query, 'following');
  }

  async counts(userId: string) {
    const [followers, following] = await Promise.all([
      this.prisma.follow.count({ where: { followingId: userId } }),
      this.prisma.follow.count({ where: { followerId: userId } }),
    ]);
    return { followers, following };
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  private async paginateEdges(
    keyField: 'followerId' | 'followingId',
    keyValue: string,
    query: PaginationDto,
    include: 'follower' | 'following',
  ) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;
    const where = { [keyField]: keyValue };

    const [items, total] = await Promise.all([
      this.prisma.follow.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          [include]: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              username: true,
              avatar: true,
            },
          },
        },
      }),
      this.prisma.follow.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }
}
