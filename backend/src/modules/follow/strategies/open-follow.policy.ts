import { Injectable } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api.error';
import { Errors } from '../../../common/constants/error.constants';
import { IFollowPolicy } from '../interfaces/follow-policy.interface';
import { FollowRepository } from '../follow.repository';

/**
 * OpenFollowPolicy — public-network default.
 *
 *  • Self-follow is rejected (CANNOT_FOLLOW_SELF).
 *  • Duplicate follow is rejected (ALREADY_FOLLOWING).
 *  • Unfollow without a forward edge is rejected (NOT_FOLLOWING).
 *  • Anyone may follow anyone else.
 *
 * Future block / mute policies can extend this class or replace it via the
 * FOLLOW_POLICY token in FollowModule.
 */
@Injectable()
export class OpenFollowPolicy implements IFollowPolicy {
  constructor(private readonly followRepository: FollowRepository) {}

  async assertCanFollow(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw ApiError.fromDefinition(Errors.CANNOT_FOLLOW_SELF);
    }
    if (await this.followRepository.findEdge(followerId, followingId)) {
      throw ApiError.fromDefinition(Errors.ALREADY_FOLLOWING);
    }
  }

  async assertCanUnfollow(followerId: string, followingId: string): Promise<void> {
    if (!(await this.followRepository.findEdge(followerId, followingId))) {
      throw ApiError.fromDefinition(Errors.NOT_FOLLOWING);
    }
  }
}
