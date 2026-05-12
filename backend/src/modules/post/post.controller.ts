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
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { CommentService } from './services/comment.service';
import { LikeService } from './services/like.service';
import { PostService } from './services/post.service';

/**
 * PostController — HTTP boundary for the post graph.
 *
 * Responsibility:
 *  Marshals HTTP into the three split services (PostService, LikeService,
 *  CommentService) and shapes the response envelope. Contains no business
 *  logic.
 *
 * Auth model:
 *  - The default guard is JwtAuthGuard (every route).
 *  - PUBLIC routes opt out via @Public(); they still receive the optional
 *    `req.user` when a Bearer token is present, so the visibility policy can
 *    use the viewer identity.
 *
 * Route map:
 *  POST   /posts                      create()         → AUTH
 *  GET    /posts/feed                 feed()           → PUBLIC (viewer-aware)
 *  GET    /posts/timeline             timeline()       → AUTH (signed-in only)
 *  GET    /posts/users/:userId        byAuthor()       → PUBLIC
 *  GET    /posts/:id                  findOne()        → PUBLIC (viewer-aware)
 *  PATCH  /posts/:id                  update()         → AUTH (owner only)
 *  DELETE /posts/:id                  remove()         → AUTH (owner only)
 *  POST   /posts/:id/like             like()           → AUTH
 *  DELETE /posts/:id/like             unlike()         → AUTH
 *  POST   /posts/:id/comments         addComment()     → AUTH
 *  GET    /posts/:id/comments         listComments()   → PUBLIC
 *  DELETE /posts/comments/:commentId  deleteComment()  → AUTH (owner only)
 */
@ApiTags('Posts')
@Controller('posts')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
export class PostController {
  constructor(
    private readonly postService: PostService,
    private readonly likeService: LikeService,
    private readonly commentService: CommentService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a travel post' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePostDto) {
    const post = await this.postService.create(user.id, dto);
    return AppResponse.fromDefinition(Responses.POST_CREATED, post);
  }

  @Public()
  @Get('feed')
  @ApiOperation({ summary: 'Public travel feed (viewer-aware; optional ?hashtag=)' })
  async feed(@Query() query: PaginationDto, @Req() req: Request, @Query('hashtag') hashtag?: string) {
    const viewerId = (req as unknown as { user?: AuthenticatedUser }).user?.id ?? null;
    const { items, meta } = await this.postService.feed(query, { viewerId }, { hashtag });
    return AppResponse.fromDefinition(Responses.POSTS_FETCHED, items, meta);
  }

  @Get('timeline')
  @ApiOperation({ summary: 'Posts from accounts you follow' })
  async timeline(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationDto) {
    const { items, meta } = await this.postService.timeline(user.id, query);
    return AppResponse.fromDefinition(Responses.POSTS_FETCHED, items, meta);
  }

  @Public()
  @Get('users/:userId')
  @ApiOperation({ summary: 'List posts by a specific author' })
  async byAuthor(
    @Param('userId') userId: string,
    @Query() query: PaginationDto,
    @Req() req: Request,
  ) {
    const viewerId = (req as unknown as { user?: AuthenticatedUser }).user?.id ?? null;
    const { items, meta } = await this.postService.byAuthor(userId, query, { viewerId });
    return AppResponse.fromDefinition(Responses.POSTS_FETCHED, items, meta);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a single post by id (viewer-aware)' })
  async findOne(@Param('id') id: string, @Req() req: Request) {
    const viewerId = (req as unknown as { user?: AuthenticatedUser }).user?.id ?? null;
    const post = await this.postService.findByIdForViewer(id, { viewerId });
    return AppResponse.fromDefinition(Responses.POST_FETCHED, post);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update your own post' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePostDto,
  ) {
    const post = await this.postService.update(id, user.id, dto);
    return AppResponse.fromDefinition(Responses.POST_UPDATED, post);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete your own post' })
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.postService.remove(id, user.id);
    return AppResponse.fromDefinition(Responses.POST_DELETED);
  }

  // ─── Likes ──────────────────────────────────────────────────────────────
  @Post(':id/like')
  @HttpCode(200)
  @ApiOperation({ summary: 'Like a post' })
  async like(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.likeService.like(id, user.id);
    return AppResponse.fromDefinition(Responses.POST_LIKED);
  }

  @Delete(':id/like')
  @HttpCode(200)
  @ApiOperation({ summary: 'Unlike a post' })
  async unlike(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.likeService.unlike(id, user.id);
    return AppResponse.fromDefinition(Responses.POST_UNLIKED);
  }

  // ─── Comments ───────────────────────────────────────────────────────────
  @Post(':id/comments')
  @ApiOperation({ summary: 'Add a comment to a post' })
  async addComment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCommentDto,
  ) {
    const comment = await this.commentService.addComment(id, user.id, dto.content, dto.parentId);
    return AppResponse.fromDefinition(Responses.COMMENT_CREATED, comment);
  }

  @Public()
  @Get(':id/comments')
  @ApiOperation({ summary: 'List comments on a post' })
  async listComments(@Param('id') id: string, @Query() query: PaginationDto) {
    const { items, meta } = await this.commentService.list(id, query);
    return AppResponse.fromDefinition(Responses.COMMENTS_FETCHED, items, meta);
  }

  @Delete('comments/:commentId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete your own comment' })
  async deleteComment(
    @Param('commentId') commentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.commentService.remove(commentId, user.id);
    return AppResponse.fromDefinition(Responses.COMMENT_DELETED);
  }
}
