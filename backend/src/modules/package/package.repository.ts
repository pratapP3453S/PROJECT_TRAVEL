import { Injectable } from '@nestjs/common';
import { Package } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BaseRepository } from '../../database/repositories/base.repository';

/**
 * PackageRepository — Prisma data access for the packages table.
 *
 * Search lives in IPackageSearchStrategy (so the engine can be swapped); this
 * class owns the small set of single-row reads / writes that always go through
 * Prisma directly and never benefit from a search engine round-trip.
 *
 * Soft-delete: every read here filters `deletedAt: null`. The base class
 * `findById()` does not — use `findActiveById()` instead.
 */
@Injectable()
export class PackageRepository extends BaseRepository<Package> {
  protected readonly modelName = 'package';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Active record by id, including the agency mini-profile. */
  async findActiveById(id: string): Promise<Package | null> {
    return this.prisma.package.findFirst({
      where: { id, deletedAt: null },
      include: { agency: { select: { id: true, name: true, slug: true, logo: true } } },
    });
  }

  /** Active record by URL slug, including the agency mini-profile. */
  async findBySlug(slug: string): Promise<Package | null> {
    return this.prisma.package.findFirst({
      where: { slug, deletedAt: null },
      include: { agency: { select: { id: true, name: true, slug: true, logo: true } } },
    });
  }

  /** Existence probe used by the slug generator's collision check. */
  async slugTaken(slug: string): Promise<boolean> {
    const row = await this.prisma.package.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true },
    });
    return row !== null;
  }

  /**
   * Bumps the denormalised booking counter. Called by BookingService after a
   * successful booking so package list cards can show "X booked recently"
   * without a join.
   */
  async incrementBookingCount(packageId: string, by = 1): Promise<void> {
    await this.prisma.package.update({
      where: { id: packageId },
      data: { bookingCount: { increment: by } },
    });
  }
}
