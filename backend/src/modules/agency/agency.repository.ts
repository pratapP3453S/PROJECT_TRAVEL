import { Injectable } from '@nestjs/common';
import { Agency } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  BaseRepository,
  PaginatedFindResult,
} from '../../database/repositories/base.repository';
import { PaginationDto } from '../../common/dto/pagination.dto';

/**
 * AgencyRepository — data access layer for the agencies table.
 *
 * Responsibility: encapsulates every Prisma call related to an Agency record.
 * Extends BaseRepository<Agency> for generic CRUD (findById, update, softDelete,
 * findManyPaginated) and adds agency-specific methods that other repositories
 * should not own.
 *
 * Soft-delete: every read here filters `deletedAt: null`. The base class
 * `findById()` does NOT filter on deletion, so callers must NOT use it directly
 * for active-record reads — go through `findActiveById()` instead.
 *
 * Used by: AgencyService
 * Inherits: BaseRepository<Agency> → src/database/repositories/base.repository.ts
 */
@Injectable()
export class AgencyRepository extends BaseRepository<Agency> {
  protected readonly modelName = 'agency';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Active record by id (excludes soft-deleted). */
  async findActiveById(id: string): Promise<Agency | null> {
    return this.prisma.agency.findFirst({ where: { id, deletedAt: null } });
  }

  /** Active record by URL slug — used by public detail pages. */
  async findBySlug(slug: string): Promise<Agency | null> {
    return this.prisma.agency.findFirst({ where: { slug, deletedAt: null } });
  }

  /** Reverse lookup from owner User id (one-agency-per-user invariant). */
  async findByOwnerId(ownerId: string): Promise<Agency | null> {
    return this.prisma.agency.findFirst({ where: { ownerId, deletedAt: null } });
  }

  /**
   * Returns a paginated, optionally-filtered list of active agencies.
   * Used by both public directory (filters to VERIFIED) and admin views.
   */
  async findAllPaginated(
    query: PaginationDto,
    filters: { status?: string; search?: string } = {},
  ): Promise<PaginatedFindResult<Agency>> {
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc' } = query;

    const where: Record<string, unknown> = { deletedAt: null };
    if (filters.status) where['status'] = filters.status;
    if (filters.search) {
      where['OR'] = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { slug: { contains: filters.search, mode: 'insensitive' } },
        { city: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.findManyPaginated({
      page,
      limit,
      where,
      orderBy: { [sortBy]: sortOrder },
    });
  }

  /** Existence probe used by the slug generator's collision check. */
  async slugTaken(slug: string): Promise<boolean> {
    const row = await this.prisma.agency.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }
}
