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
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { Responses } from '../../common/constants/response.constants';
import { ApiResponse as AppResponse } from '../../common/responses/api.response';
import { BookingService } from './booking.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';

/**
 * BookingController — HTTP boundary for the booking lifecycle.
 *
 * Auth model:
 *  - Every route requires authentication.
 *  - Booking creation is restricted to TRAVELER (or legacy USER) roles.
 *  - Agency-side reads / status writes are restricted to AGENCY.
 *  - Detail reads are scoped: traveler reads own; agency reads own packages';
 *    enforcement lives in BookingService.getForUser().
 *
 * Route map:
 *  POST   /bookings              create()         → TRAVELER, USER
 *  GET    /bookings/mine         listMine()       → AUTH (traveler view)
 *  GET    /bookings/agency       listForAgency()  → AGENCY
 *  GET    /bookings/:id          findOne()        → AUTH (scoped by service)
 *  PATCH  /bookings/:id/status   setStatus()      → AGENCY
 *  DELETE /bookings/:id          cancel()         → AUTH (traveler-owned)
 */
@ApiTags('Bookings')
@Controller('bookings')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  @Post()
  @Roles(Role.TRAVELER, Role.USER)
  @ApiOperation({ summary: 'Create a booking against a package' })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBookingDto) {
    const booking = await this.bookingService.create(user.id, dto);
    // Re-fetch to surface includes — keeps the wire shape consistent across
    // create / read endpoints.
    const full = await this.bookingService.findById(booking.id);
    return AppResponse.fromDefinition(Responses.BOOKING_CREATED, this.bookingService.toPublic(full));
  }

  @Get('mine')
  @ApiOperation({ summary: 'List my bookings (as traveler)' })
  async listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationDto) {
    const { items, meta } = await this.bookingService.listMine(user.id, query);
    return AppResponse.fromDefinition(
      Responses.BOOKINGS_FETCHED,
      items.map((b) => this.bookingService.toPublic(b)),
      meta,
    );
  }

  @Get('agency')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'List bookings for my agency’s packages' })
  async listForAgency(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationDto) {
    const { items, meta } = await this.bookingService.listForAgencyOwner(user.id, query);
    return AppResponse.fromDefinition(
      Responses.BOOKINGS_FETCHED,
      items.map((b) => this.bookingService.toPublic(b)),
      meta,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a booking by id (traveler or owning agency only)' })
  @ApiParam({ name: 'id', description: 'Booking UUID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const isAgency = user.role === Role.AGENCY;
    const booking = await this.bookingService.getForUser(id, user.id, isAgency);
    return AppResponse.fromDefinition(Responses.BOOKING_FETCHED, this.bookingService.toPublic(booking));
  }

  @Patch(':id/status')
  @Roles(Role.AGENCY)
  @ApiOperation({ summary: 'Agency: progress a booking through its status machine' })
  async setStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    const booking = await this.bookingService.setStatusAsAgency(id, user.id, dto.status);
    const full = await this.bookingService.findById(booking.id);
    return AppResponse.fromDefinition(Responses.BOOKING_UPDATED, this.bookingService.toPublic(full));
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Traveler: cancel my booking' })
  async cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    const booking = await this.bookingService.cancel(id, user.id);
    const full = await this.bookingService.findById(booking.id);
    return AppResponse.fromDefinition(
      Responses.BOOKING_CANCELLED,
      this.bookingService.toPublic(full),
    );
  }
}
