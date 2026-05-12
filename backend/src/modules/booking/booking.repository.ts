import { Injectable } from '@nestjs/common';
import { Booking, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  BaseRepository,
  PaginatedFindResult,
} from '../../database/repositories/base.repository';
import { ApiResponse } from '../../common/responses/api.response';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { BOOKING_DEFAULTS } from './constants/booking.constants';

/**
 * BookingRepository — Prisma data access for the bookings table.
 *
 * Soft-delete: every read here filters `deletedAt: null`. The base class
 * `findById()` does not — use `findActiveById()` for live-record reads.
 *
 * The `package` and `traveler` includes are colocated here so every list /
 * detail read consistently surfaces the mini-profiles that the UI expects.
 *
 * Inherits BaseRepository<Booking>.
 */
@Injectable()
export class BookingRepository extends BaseRepository<Booking> {
  protected readonly modelName = 'booking';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Active record by id, with package + traveler mini-profiles included. */
  async findActiveById(id: string): Promise<Booking | null> {
    return this.prisma.booking.findFirst({
      where: { id, deletedAt: null },
      include: {
        package: { select: { id: true, title: true, slug: true, images: true } },
        traveler: { select: { id: true, firstName: true, lastName: true, avatar: true } },
      },
    });
  }

  /** Lookup by the human-friendly reference (used by support tooling). */
  async findByReference(reference: string): Promise<Booking | null> {
    return this.prisma.booking.findFirst({
      where: { reference, deletedAt: null },
      include: { package: true },
    });
  }

  async findForTraveler(travelerId: string, query: PaginationDto) {
    return this.paginate({ travelerId, deletedAt: null }, query);
  }

  async findForAgency(agencyId: string, query: PaginationDto) {
    return this.paginate({ package: { agencyId }, deletedAt: null }, query);
  }

  // ─── Internal ───────────────────────────────────────────────────────────

  private async paginate(
    where: Prisma.BookingWhereInput,
    query: PaginationDto,
  ): Promise<PaginatedFindResult<Booking>> {
    const { page = 1, limit = BOOKING_DEFAULTS.DEFAULT_LIMIT } = query;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          package: { select: { id: true, title: true, slug: true, images: true } },
          traveler: { select: { id: true, firstName: true, lastName: true, avatar: true } },
        },
      }),
      this.prisma.booking.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }
}
