import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { AdminService } from './admin.service';
import { RejectAgencyDto } from './dto/reject-agency.dto';

/**
 * AdminController — back-office surface mounted at `/admin`.
 *
 * Auth model: every route requires `ADMIN` or `SUPER_ADMIN`. The role
 * decorator on the class scopes the entire controller; individual handlers
 * never need to re-state it.
 *
 * Route map:
 *  GET   /admin/dashboard                 dashboard()        Top-line counts
 *  GET   /admin/agencies/pending          pendingAgencies()  Verification queue
 *  POST  /admin/agencies/:id/approve      approveAgency()    → VERIFIED
 *  POST  /admin/agencies/:id/reject       rejectAgency()     → REJECTED + email
 */
@ApiTags('Admin')
@ApiBearerAuth('JWT-auth')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: '[Admin] Dashboard summary counts' })
  async dashboard() {
    const data = await this.adminService.dashboardSummary();
    return AppResponse.fromDefinition(Responses.OK, data);
  }

  @Get('agencies/pending')
  @ApiOperation({ summary: '[Admin] Agencies awaiting verification (FIFO)' })
  async pendingAgencies(@Query() query: PaginationDto) {
    const { items, meta } = await this.adminService.pendingAgencies(query);
    return AppResponse.fromDefinition(Responses.AGENCIES_FETCHED, items, meta);
  }

  @Post('agencies/:id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Approve an agency (manual override)' })
  async approveAgency(@Param('id') id: string) {
    await this.adminService.approveAgency(id);
    return AppResponse.fromDefinition(Responses.AGENCY_APPROVED);
  }

  @Post('agencies/:id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Reject an agency with a reason (notifies owner)' })
  async rejectAgency(@Param('id') id: string, @Body() dto: RejectAgencyDto) {
    await this.adminService.rejectAgency(id, dto.reason);
    return AppResponse.fromDefinition(Responses.AGENCY_REJECTED);
  }
}
