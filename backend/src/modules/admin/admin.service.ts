import { Injectable, Logger } from '@nestjs/common';
import { AgencyStatus, BookingStatus, PackageStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { ApiResponse } from '../../common/responses/api.response';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { AgencyRepository } from '../agency/agency.repository';
import { AgencyService } from '../agency/agency.service';
import { NotificationService } from '../notification/notification.service';

/**
 * AdminService — read-mostly facade over the platform for back-office views.
 *
 * Responsibility:
 *  Provides the queries the admin dashboard needs (pending verifications,
 *  recent activity, top-line counts) and the mutate-with-notification helpers
 *  for explicit agency approvals/rejections.
 *
 * Permission scope:
 *  Every endpoint that calls in here is gated by `@Roles(Role.ADMIN, Role.SUPER_ADMIN)`
 *  in the controller — this service intentionally trusts that and does not
 *  re-check role.
 *
 * Notes:
 *  • The dashboard summary uses parallel `count` queries — cheap (~5ms total
 *    on PG with the indexes we already declare) so we don't bother caching.
 *  • Approve / reject mutate the agency through `AgencyService.setStatus` so
 *    the verification policy's transition table stays the single source of
 *    truth for what's allowed.
 */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly agencyRepository: AgencyRepository,
    private readonly agencyService: AgencyService,
    private readonly notifications: NotificationService,
    private readonly cache: CacheService,
  ) {}

  /** Top-line counts for the admin home screen. Cached 60 s. */
  async dashboardSummary() {
    return this.cache.getOrSet(
      CACHE_KEYS.ADMIN_DASHBOARD(),
      async () => {
        const [
          totalUsers,
          totalAgencies,
          pendingAgencies,
          totalPackages,
          publishedPackages,
          totalBookings,
          pendingBookings,
        ] = await Promise.all([
          this.prisma.user.count({ where: { deletedAt: null } }),
          this.prisma.agency.count({ where: { deletedAt: null } }),
          this.prisma.agency.count({
            where: { deletedAt: null, status: AgencyStatus.PENDING_VERIFICATION },
          }),
          this.prisma.package.count({ where: { deletedAt: null } }),
          this.prisma.package.count({
            where: { deletedAt: null, status: PackageStatus.PUBLISHED },
          }),
          this.prisma.booking.count({ where: { deletedAt: null } }),
          this.prisma.booking.count({
            where: { deletedAt: null, status: BookingStatus.PENDING },
          }),
        ]);
        return {
          users: { total: totalUsers },
          agencies: { total: totalAgencies, pending: pendingAgencies },
          packages: { total: totalPackages, published: publishedPackages },
          bookings: { total: totalBookings, pending: pendingBookings },
        };
      },
      60,
    );
  }

  /**
   * Paginated list of agencies awaiting verification. Sorted oldest-first so
   * onboarding queue follows FIFO — fairest to applicants.
   */
  async pendingAgencies(query: PaginationDto) {
    const { page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;
    const where = { deletedAt: null, status: AgencyStatus.PENDING_VERIFICATION };

    const [items, total] = await Promise.all([
      this.prisma.agency.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'asc' },
        include: {
          owner: {
            select: { id: true, email: true, firstName: true, lastName: true, avatar: true },
          },
          documents: { where: { deletedAt: null } },
        },
      }),
      this.prisma.agency.count({ where }),
    ]);
    return { items, meta: ApiResponse.buildMeta(total, page, limit) };
  }

  /**
   * Manual admin approval — moves the agency to VERIFIED via the verification
   * policy (the policy's transition table is what actually decides legality).
   */
  async approveAgency(agencyId: string): Promise<void> {
    const agency = await this.agencyRepository.findActiveById(agencyId);
    if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);

    await this.agencyService.setStatus(agencyId, AgencyStatus.VERIFIED);
    await this.cache.del(CACHE_KEYS.ADMIN_DASHBOARD());

    const owner = await this.prisma.user.findUnique({
      where: { id: agency.ownerId },
      select: { email: true, firstName: true },
    });
    if (owner) {
      try {
        await this.notifications.sendAgencyVerified({
          to: owner.email,
          firstName: owner.firstName,
          agencyName: agency.name,
        });
      } catch (err) {
        this.logger.warn(
          `Agency-verified notification failed for agency=${agencyId}`,
          err as Error,
        );
      }
    }
    this.logger.log(`Agency ${agencyId} approved by admin.`);
  }

  /**
   * Manual admin rejection — moves the agency to REJECTED. `reason` is
   * delivered in the notification email so the owner can re-apply.
   */
  async rejectAgency(agencyId: string, reason?: string): Promise<void> {
    const agency = await this.agencyRepository.findActiveById(agencyId);
    if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);

    await this.agencyService.setStatus(agencyId, AgencyStatus.REJECTED);
    await this.cache.del(CACHE_KEYS.ADMIN_DASHBOARD());

    const owner = await this.prisma.user.findUnique({
      where: { id: agency.ownerId },
      select: { email: true, firstName: true },
    });
    if (owner) {
      try {
        await this.notifications.sendAgencyRejected({
          to: owner.email,
          firstName: owner.firstName,
          agencyName: agency.name,
          reason,
        });
      } catch (err) {
        this.logger.warn(
          `Agency-rejected notification failed for agency=${agencyId}`,
          err as Error,
        );
      }
    }
    this.logger.log(`Agency ${agencyId} rejected by admin (reason=${reason ?? 'n/a'}).`);
  }
}
