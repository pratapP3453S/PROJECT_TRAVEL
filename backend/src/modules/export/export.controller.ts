import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { ExportService } from './export.service';
import { CreateExportJobDto } from './dto/create-export-job.dto';

/**
 * ExportController
 *
 * POST /exports            — queue a new export job
 * GET  /exports/me         — list my export jobs
 * GET  /exports/:id        — job status + download link
 * GET  /exports/download/:docId — stream the file (local storage)
 */
@Controller('exports')
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Post()
  @Roles(Role.AGENCY, Role.ADMIN, Role.SUPER_ADMIN)
  requestExport(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateExportJobDto) {
    return this.exportService.requestExport(user.id, dto);
  }

  @Get('me')
  getMyJobs(@CurrentUser() user: AuthenticatedUser) {
    return this.exportService.getMyJobs(user.id);
  }

  @Get(':id')
  getJob(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.exportService.getJob(id, user.id);
  }
}
