import { Inject, Injectable, Logger } from '@nestjs/common';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { FOLLOW_POLICY } from './constants/follow.constants';
import { FollowRepository } from './follow.repository';
import { IFollowPolicy } from './interfaces/follow-policy.interface';
import { FollowCounts } from './interfaces/follow.interface';

/**
 * FollowService — thin orchestrator for the follow graph.
 *
 * Responsibility:
 *  Delegates allow/deny decisions to IFollowPolicy, then mutates the edge via
 *  FollowRepository. By keeping the policy out of this class we can swap to
 *  a follow-request workflow, block / mute lists, or rate limits without
 *  touching the orchestrator.
 *
 * Dependencies:
 *  - IFollowPolicy     : decides whether a (follow|unfollow) call is allowed
 *  - FollowRepository  : Prisma data access for the follows table
 *
 * Used by: FollowController, PostService (for "Following" timeline filter)
 */
@Injectable()
export class FollowService {
  private readonly logger = new Logger(FollowService.name);

  constructor(
    private readonly followRepository: FollowRepository,
    @Inject(FOLLOW_POLICY) private readonly policy: IFollowPolicy,
  ) {}

  /**
   * Creates the directed (followerId → followingId) edge after the policy
   * permits it. Idempotency note: callers that retry on 5xx should expect
   * `ALREADY_FOLLOWING` (409) on the second call — that is the correct
   * outcome (the first call succeeded).
   */
  async follow(followerId: string, followingId: string): Promise<void> {
    await this.policy.assertCanFollow(followerId, followingId);
    await this.followRepository.createEdge(followerId, followingId);
    this.logger.log(`Follow: ${followerId} → ${followingId}`);
  }

  async unfollow(followerId: string, followingId: string): Promise<void> {
    await this.policy.assertCanUnfollow(followerId, followingId);
    await this.followRepository.deleteEdge(followerId, followingId);
    this.logger.log(`Unfollow: ${followerId} ✕ ${followingId}`);
  }

  followers(userId: string, query: PaginationDto) {
    return this.followRepository.listFollowers(userId, query);
  }

  following(userId: string, query: PaginationDto) {
    return this.followRepository.listFollowing(userId, query);
  }

  counts(userId: string): Promise<FollowCounts> {
    return this.followRepository.counts(userId);
  }
}
