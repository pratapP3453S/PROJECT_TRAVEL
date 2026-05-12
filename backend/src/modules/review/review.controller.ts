import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { ReviewTarget } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewService } from './review.service';

/**
 * ReviewController — HTTP boundary for the polymorphic Review entity.
 *
 * Auth model:
 *  - Create / update / delete: authenticated owner only.
 *  - List: public (review counts and ratings drive product discovery, so
 *    they must be visible to anonymous browsers).
 *
 * Route map:
 *  POST   /reviews                           create()  → AUTH
 *  GET    /reviews/:targetType/:targetId     list()    → PUBLIC
 *  PATCH  /reviews/:id                       update()  → AUTH (owner)
 *  DELETE /reviews/:id                       remove()  → AUTH (owner)
 */
@ApiTags('Reviews')
@Controller('reviews')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @ApiOperation({ summary: 'Create a review (one per user per target)' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    const review = await this.reviewService.create(user.id, dto);
    return AppResponse.fromDefinition(Responses.REVIEW_CREATED, review);
  }

  @Public()
  @Get(':targetType/:targetId')
  @ApiOperation({ summary: 'List reviews for a package or agency' })
  @ApiParam({ name: 'targetType', enum: ReviewTarget })
  @ApiParam({ name: 'targetId', description: 'UUID of the target row' })
  async list(
    @Param('targetType') targetType: ReviewTarget,
    @Param('targetId') targetId: string,
    @Query() query: PaginationDto,
  ) {
    const { items, meta } = await this.reviewService.list(targetType, targetId, query);
    return AppResponse.fromDefinition(Responses.REVIEWS_FETCHED, items, meta);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update your own review' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateReviewDto,
  ) {
    const review = await this.reviewService.update(id, user.id, dto);
    return AppResponse.fromDefinition(Responses.REVIEW_UPDATED, review);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete your own review' })
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.reviewService.remove(id, user.id);
    return AppResponse.fromDefinition(Responses.REVIEW_DELETED);
  }
}
