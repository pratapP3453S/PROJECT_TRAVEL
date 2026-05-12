import { Controller, Delete, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { FollowService } from './follow.service';

/**
 * FollowController — HTTP boundary for the follow graph.
 *
 * Mounted under `/users` because each route operates on a target user id —
 * keeping the URL space user-centric rather than introducing an awkward
 * `/follows` prefix that wouldn't add semantics.
 *
 * Route map:
 *  POST   /users/:userId/follow         follow()      → authenticated (any role)
 *  DELETE /users/:userId/follow         unfollow()    → authenticated (any role)
 *  GET    /users/:userId/followers      followers()   → PUBLIC (paginated)
 *  GET    /users/:userId/following      following()   → PUBLIC (paginated)
 *  GET    /users/:userId/follow-counts  counts()      → PUBLIC
 */
@ApiTags('Follows')
@Controller('users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
export class FollowController {
  constructor(private readonly followService: FollowService) {}

  @Post(':userId/follow')
  @HttpCode(201)
  @ApiOperation({ summary: 'Follow a user' })
  @ApiParam({ name: 'userId', description: 'User ID to follow' })
  async follow(@Param('userId') userId: string, @CurrentUser() me: AuthenticatedUser) {
    await this.followService.follow(me.id, userId);
    return AppResponse.fromDefinition(Responses.FOLLOW_CREATED);
  }

  @Delete(':userId/follow')
  @HttpCode(200)
  @ApiOperation({ summary: 'Unfollow a user' })
  @ApiParam({ name: 'userId', description: 'User ID to unfollow' })
  async unfollow(@Param('userId') userId: string, @CurrentUser() me: AuthenticatedUser) {
    await this.followService.unfollow(me.id, userId);
    return AppResponse.fromDefinition(Responses.FOLLOW_REMOVED);
  }

  @Public()
  @Get(':userId/followers')
  @ApiOperation({ summary: 'List followers of a user' })
  async followers(@Param('userId') userId: string, @Query() query: PaginationDto) {
    const { items, meta } = await this.followService.followers(userId, query);
    return AppResponse.fromDefinition(Responses.FOLLOWERS_FETCHED, items, meta);
  }

  @Public()
  @Get(':userId/following')
  @ApiOperation({ summary: 'List who a user follows' })
  async following(@Param('userId') userId: string, @Query() query: PaginationDto) {
    const { items, meta } = await this.followService.following(userId, query);
    return AppResponse.fromDefinition(Responses.FOLLOWING_FETCHED, items, meta);
  }

  @Public()
  @Get(':userId/follow-counts')
  @ApiOperation({ summary: 'Follower / following counts for a user' })
  async counts(@Param('userId') userId: string) {
    const counts = await this.followService.counts(userId);
    return AppResponse.fromDefinition(Responses.FOLLOWERS_FETCHED, counts);
  }
}
