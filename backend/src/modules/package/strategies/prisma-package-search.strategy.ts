import { Injectable } from '@nestjs/common';
import { Package, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { ApiResponse } from '../../../common/responses/api.response';
import { PaginatedFindResult } from '../../../database/repositories/base.repository';
import { PACKAGE_DEFAULTS } from '../constants/package.constants';
import { PackageQueryDto } from '../dto/package-query.dto';
import { IPackageSearchStrategy } from '../interfaces/package-search-strategy.interface';

/**
 * PrismaPackageSearch — default IPackageSearchStrategy.
 *
 * Behaviour:
 *  - WHERE deleted_at IS NULL  (always)
 *  - status, agencyId, durationDays  → exact match when supplied
 *  - destination → array `has` filter (Prisma uses GIN-friendly @> in PG)
 *  - minPrice / maxPrice → range filter on the Decimal column
 *  - search → case-insensitive OR across title / summary / description
 *  - orderBy → caller-provided sortBy + sortOrder, default `createdAt desc`
 *
 * Returns the paginated envelope ready to hand back to the service.
 */
@Injectable()
export class PrismaPackageSearch implements IPackageSearchStrategy {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: PackageQueryDto): Promise<PaginatedFindResult<Package>> {
    const {
      page = 1,
      limit = PACKAGE_DEFAULTS.DEFAULT_LIMIT,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search,
      destination,
      minPrice,
      maxPrice,
      durationDays,
      agencyId,
      status,
    } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.PackageWhereInput = { deletedAt: null };
    if (status) where.status = status;
    if (agencyId) where.agencyId = agencyId;
    if (durationDays) where.durationDays = durationDays;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) (where.price as Prisma.DecimalFilter).gte = minPrice;
      if (maxPrice !== undefined) (where.price as Prisma.DecimalFilter).lte = maxPrice;
    }

    if (destination) where.destinations = { has: destination };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { summary: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.package.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          agency: { select: { id: true, name: true, slug: true, logo: true } },
        },
      }),
      this.prisma.package.count({ where }),
    ]);

    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }
}
