import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AnalyticsService } from './analytics.service';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';

/**
 * AnalyticsController
 *
 * GET /analytics/agency/me       — agency owner: their own summary
 * GET /analytics/agency/:id      — admin: any agency's summary
 * GET /analytics/platform        — admin: platform-wide summary
 * GET /analytics/snapshots/:dim  — historical snapshots (admin)
 */
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('agency/me')
  @Roles(Role.AGENCY)
  async getMyAnalytics(@CurrentUser() user: AuthenticatedUser, @Query() q: AnalyticsQueryDto) {
    const agency = await this.prisma.agency.findUnique({ where: { ownerId: user.id }, select: { id: true } });
    if (!agency) throw new NotFoundException('Agency not found for current user');
    return this.analyticsService.getAgencyAnalytics(agency.id, q.days);
  }

  @Get('platform')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  getPlatformAnalytics(@Query() q: AnalyticsQueryDto) {
    return this.analyticsService.getPlatformAnalytics(q.days);
  }

  @Get('snapshots/:dimension')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  getSnapshots(
    @Param('dimension') dimension: string,
    @Query('entityId') entityId?: string,
    @Query('period') period?: string,
    @Query('limit') limit?: string,
  ) {
    return this.analyticsService.getSnapshots(
      dimension,
      entityId,
      period ?? 'monthly',
      limit ? parseInt(limit, 10) : 12,
    );
  }

  @Get('agency/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  getAgencyAnalytics(
    @Param('id', ParseUUIDPipe) agencyId: string,
    @Query() q: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getAgencyAnalytics(agencyId, q.days);
  }
}
