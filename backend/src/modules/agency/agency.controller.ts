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
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AgencyStatus, Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { AgencyDocumentService } from './agency-document.service';
import { AgencyService } from './agency.service';
import { CreateAgencyDto } from './dto/create-agency.dto';
import { SetAgencyStatusDto } from './dto/set-agency-status.dto';
import { UpdateAgencyDto } from './dto/update-agency.dto';
import {
  ReviewAgencyDocumentDto,
  UploadAgencyDocumentDto,
} from './dto/upload-agency-document.dto';

/**
 * AgencyController — HTTP boundary for tourism agency profiles.
 *
 * Responsibility: validates inbound HTTP requests, delegates all business
 * decisions to AgencyService, and shapes responses with the standard envelope.
 * Contains no business logic.
 *
 * Route prefix : /agencies
 * Auth model   :
 *   - PUBLIC reads  : list, get-by-id, get-by-slug (anyone — Verified-only filter applied in service)
 *   - AGENCY writes : create / update self
 *   - ADMIN actions : status transitions, soft-delete
 *
 * Route map:
 *  POST   /agencies            create()      → AGENCY              create my agency
 *  GET    /agencies/me         getMine()     → AGENCY              read my own agency
 *  GET    /agencies            findAll()     → PUBLIC              public directory
 *  GET    /agencies/slug/:slug findBySlug()  → PUBLIC              public detail page
 *  GET    /agencies/:id        findOne()     → PUBLIC              public detail by id
 *  PATCH  /agencies/:id        update()      → AGENCY (owner)      edit own agency
 *  PATCH  /agencies/:id/status setStatus()   → ADMIN, SUPER_ADMIN  verify / suspend
 *  DELETE /agencies/:id        remove()      → ADMIN, SUPER_ADMIN  soft-delete
 */
@ApiTags('Agencies')
@Controller('agencies')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AgencyController {
  constructor(
    private readonly agencyService: AgencyService,
    private readonly documentService: AgencyDocumentService,
  ) {}

  @Post()
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Create the current user’s agency profile' })
  @ApiResponse({ status: 201, description: 'Agency created' })
  @ApiResponse({ status: 409, description: 'Owner already has an agency, or slug taken' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAgencyDto) {
    const agency = await this.agencyService.create(user.id, dto);
    return AppResponse.fromDefinition(Responses.AGENCY_CREATED, this.agencyService.toPublic(agency));
  }

  @Get('me')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Get the current agency owner’s profile' })
  async getMine(@CurrentUser() user: AuthenticatedUser) {
    const agency = await this.agencyService.findByOwner(user.id);
    return AppResponse.fromDefinition(Responses.AGENCY_FETCHED, this.agencyService.toPublic(agency));
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse the public agency directory (VERIFIED only)' })
  async findAll(@Query() query: PaginationDto) {
    const { items, meta } = await this.agencyService.findAll(query, {
      status: AgencyStatus.VERIFIED,
      search: query.search,
    });
    return AppResponse.fromDefinition(
      Responses.AGENCIES_FETCHED,
      items.map((a) => this.agencyService.toPublic(a)),
      meta,
    );
  }

  @Public()
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get an agency by slug (public)' })
  @ApiParam({ name: 'slug', description: 'URL-safe agency slug' })
  async findBySlug(@Param('slug') slug: string) {
    const agency = await this.agencyService.findBySlug(slug);
    return AppResponse.fromDefinition(Responses.AGENCY_FETCHED, this.agencyService.toPublic(agency));
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get an agency by id (public)' })
  @ApiParam({ name: 'id', description: 'Agency UUID' })
  async findOne(@Param('id') id: string) {
    const agency = await this.agencyService.findById(id);
    return AppResponse.fromDefinition(Responses.AGENCY_FETCHED, this.agencyService.toPublic(agency));
  }

  @Patch(':id')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Update an agency you own' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAgencyDto,
  ) {
    const agency = await this.agencyService.update(id, user.id, dto);
    return AppResponse.fromDefinition(Responses.AGENCY_UPDATED, this.agencyService.toPublic(agency));
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: '[Admin] Transition agency verification status' })
  async setStatus(@Param('id') id: string, @Body() dto: SetAgencyStatusDto) {
    const agency = await this.agencyService.setStatus(id, dto.status);
    return AppResponse.fromDefinition(Responses.AGENCY_UPDATED, this.agencyService.toPublic(agency));
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Soft-delete an agency' })
  async remove(@Param('id') id: string) {
    await this.agencyService.remove(id);
    return AppResponse.fromDefinition(Responses.AGENCY_UPDATED);
  }

  // ─── Verification documents ────────────────────────────────────────────

  /**
   * Owner uploads a verification document.
   *
   * The actual file bytes flow through the existing Upload module — the body
   * here is just (type, fileUrl). Re-submitting the same `type` upserts the
   * row (status reset to PENDING_REVIEW, prior reviewer notes cleared).
   */
  @Post('me/documents')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Upload (or re-upload) a verification document' })
  async uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadAgencyDocumentDto,
  ) {
    const doc = await this.documentService.upload(user.id, dto.type, dto.fileUrl);
    return AppResponse.fromDefinition(Responses.AGENCY_DOCUMENT_UPLOADED, doc);
  }

  @Get('me/documents')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'List my agency’s verification documents' })
  async listMyDocuments(@CurrentUser() user: AuthenticatedUser) {
    const docs = await this.documentService.listMine(user.id);
    return AppResponse.fromDefinition(Responses.AGENCY_DOCUMENTS_FETCHED, docs);
  }

  @Get(':id/documents')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: '[Admin] List documents for a specific agency' })
  async listAgencyDocuments(@Param('id') agencyId: string) {
    const docs = await this.documentService.listForAgency(agencyId);
    return AppResponse.fromDefinition(Responses.AGENCY_DOCUMENTS_FETCHED, docs);
  }

  @Patch('documents/:id/review')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: '[Admin] Approve or reject a verification document' })
  async reviewDocument(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReviewAgencyDocumentDto,
  ) {
    const doc = await this.documentService.review(
      id,
      user.id,
      dto.decision,
      dto.reviewerNotes,
    );
    return AppResponse.fromDefinition(Responses.AGENCY_DOCUMENT_REVIEWED, doc);
  }
}
