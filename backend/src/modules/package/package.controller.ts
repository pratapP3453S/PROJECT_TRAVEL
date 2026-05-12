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
import { PackageStatus, Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { CreatePackageDto } from './dto/create-package.dto';
import { PackageQueryDto } from './dto/package-query.dto';
import { UpdatePackageDto } from './dto/update-package.dto';
import { PackageService } from './package.service';

/**
 * PackageController — HTTP boundary for tourism packages.
 *
 * Auth model:
 *  - Public list / detail routes (browse + detail by id / slug)
 *  - Agency-only writes (create / update / delete-own)
 *  - Admin can also delete (cleanup of policy-violating listings)
 *
 * Route map:
 *  POST   /packages           create()    → AGENCY              create a package
 *  GET    /packages           list()      → PUBLIC              browse (PUBLISHED default)
 *  GET    /packages/mine      listMine()  → AGENCY              owner's own packages
 *  GET    /packages/slug/:slug findBySlug → PUBLIC              detail by slug (SEO)
 *  GET    /packages/:id        findOne()  → PUBLIC              detail by id
 *  PATCH  /packages/:id        update()   → AGENCY (owner)      mutate
 *  DELETE /packages/:id        remove()   → AGENCY/ADMIN        soft-delete
 */
@ApiTags('Packages')
@Controller('packages')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PackageController {
  constructor(private readonly packageService: PackageService) {}

  @Post()
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Create a tourism package (agency only)' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePackageDto) {
    const pkg = await this.packageService.create(user.id, dto);
    return AppResponse.fromDefinition(Responses.PACKAGE_CREATED, this.packageService.toPublic(pkg));
  }

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse packages with filters (PUBLISHED only)' })
  async list(@Query() query: PackageQueryDto) {
    const { items, meta } = await this.packageService.list({
      ...query,
      status: query.status ?? PackageStatus.PUBLISHED,
    } as PackageQueryDto);
    return AppResponse.fromDefinition(
      Responses.PACKAGES_FETCHED,
      items.map((p) => this.packageService.toPublic(p)),
      meta,
    );
  }

  @Get('mine')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'List packages owned by my agency (any status)' })
  async listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PackageQueryDto) {
    const { items, meta } = await this.packageService.listForOwner(user.id, query);
    return AppResponse.fromDefinition(
      Responses.PACKAGES_FETCHED,
      items.map((p) => this.packageService.toPublic(p)),
      meta,
    );
  }

  @Public()
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get package by slug (public)' })
  @ApiParam({ name: 'slug', description: 'URL-safe package slug' })
  async findBySlug(@Param('slug') slug: string) {
    const pkg = await this.packageService.findBySlug(slug);
    return AppResponse.fromDefinition(Responses.PACKAGE_FETCHED, this.packageService.toPublic(pkg));
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get package by id (public)' })
  async findOne(@Param('id') id: string) {
    const pkg = await this.packageService.findById(id);
    return AppResponse.fromDefinition(Responses.PACKAGE_FETCHED, this.packageService.toPublic(pkg));
  }

  @Patch(':id')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Update a package you own' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePackageDto,
  ) {
    const pkg = await this.packageService.update(id, user.id, dto);
    return AppResponse.fromDefinition(Responses.PACKAGE_UPDATED, this.packageService.toPublic(pkg));
  }

  @Delete(':id')
  @Roles(Role.AGENCY, Role.ADMIN, Role.SUPER_ADMIN)
  @HttpCode(200)
  @ApiOperation({ summary: 'Soft-delete a package' })
  async remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    await this.packageService.remove(id, user.id);
    return AppResponse.fromDefinition(Responses.PACKAGE_DELETED);
  }
}
