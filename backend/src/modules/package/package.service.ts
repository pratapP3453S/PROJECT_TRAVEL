import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Package, PackageStatus } from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { AgencyService } from '../agency/agency.service';
import { ISlugGenerator } from '../agency/interfaces/slug-generator.interface';
import { SubscriptionService } from '../subscription/subscription.service';
import {
  PACKAGE_PUBLISH_POLICY,
  PACKAGE_SEARCH_STRATEGY,
  PACKAGE_SLUG_GENERATOR,
} from './constants/package.constants';
import { CreatePackageDto } from './dto/create-package.dto';
import { PackageQueryDto } from './dto/package-query.dto';
import { UpdatePackageDto } from './dto/update-package.dto';
import { IPackageSearchStrategy } from './interfaces/package-search-strategy.interface';
import { IPackagePublishPolicy } from './interfaces/publish-policy.interface';
import {
  PublicPackage,
  PackageWithAgency,
  toPublicPackage,
} from './interfaces/package.interface';
import { PackageRepository } from './package.repository';

/**
 * PackageService — business logic for the tourism Package entity.
 *
 * Responsibility:
 *  Owns the package lifecycle (create / read / update / soft-delete) and
 *  search delegation. Three orthogonal rules are externalised as strategies
 *  so each can evolve without touching this service:
 *
 *   • IPackagePublishPolicy   — gates "may this agency publish?"
 *   • IPackageSearchStrategy  — owns the discovery query implementation
 *   • ISlugGenerator          — derives unique slugs from titles
 *
 *  Pricing math lives in IPricingPolicy (consumed by BookingService) — the
 *  package layer does not compute totals because price evolution and group
 *  multipliers belong in the booking value calculation, not in package CRUD.
 *
 * Used by: PackageController, BookingService (price snapshot resolution).
 */
/** Hot-path reads cached for 120 s — mutations call invalidate() immediately. */
const PKG_TTL = 120;

@Injectable()
export class PackageService {
  private readonly logger = new Logger(PackageService.name);

  constructor(
    private readonly packageRepository: PackageRepository,
    private readonly agencyService: AgencyService,
    private readonly cache: CacheService,
    @Inject(PACKAGE_SEARCH_STRATEGY) private readonly search: IPackageSearchStrategy,
    @Inject(PACKAGE_PUBLISH_POLICY) private readonly publishPolicy: IPackagePublishPolicy,
    @Inject(PACKAGE_SLUG_GENERATOR) private readonly slugGenerator: ISlugGenerator,
    /**
     * Optional — `@Optional()` so unit tests can construct PackageService
     * without booting the full subscription pipeline. In production this is
     * always present.
     */
    @Optional() private readonly subscriptionService?: SubscriptionService,
  ) {}

  /**
   * Creates a new package owned by the caller's agency.
   *
   * Flow:
   *  1. Resolve caller's Agency (404 if absent).
   *  2. IPackagePublishPolicy.assertCanPublish(agency) — throws on rejection.
   *  3. Resolve slug:
   *      - Explicit dto.slug → check uniqueness, throw 409 if taken.
   *      - Otherwise → ISlugGenerator.generate(title, slugTaken).
   *  4. Persist with all DTO fields + agencyId + computed slug.
   *
   * Throws:
   *  - ApiError [404] AGENCY_NOT_FOUND     — caller has no agency
   *  - ApiError [403] AGENCY_NOT_VERIFIED  — publish policy rejected
   *  - ApiError [409] PACKAGE_SLUG_TAKEN   — slug not free
   */
  async create(ownerId: string, dto: CreatePackageDto): Promise<Package> {
    const agency = await this.agencyService.findByOwner(ownerId);
    this.publishPolicy.assertCanPublish(agency);

    // Subscription guard runs only if the user is intending to publish.
    // DRAFT packages are always allowed (no quota implication).
    const willPublish = (dto.status ?? PackageStatus.DRAFT) === PackageStatus.PUBLISHED;
    if (willPublish && this.subscriptionService) {
      await this.subscriptionService.guardCanPublish(agency.id);
    }

    const slug = await this.resolveSlug(dto);

    // Lifecycle dates: stamp publishedAt + expiresAt when the row is going
    // out as PUBLISHED. The expiry uses the active plan's packageActiveDays.
    let publishedAt: Date | null = null;
    let expiresAt: Date | null = null;
    if (willPublish && this.subscriptionService) {
      const plan = await this.subscriptionService.resolveActivePlan(agency.id);
      if (plan) {
        publishedAt = new Date();
        expiresAt = new Date(
          publishedAt.getTime() + plan.packageActiveDays * 24 * 60 * 60 * 1000,
        );
      }
    }

    const created = await this.packageRepository.create({
      ...dto,
      slug,
      agencyId: agency.id,
      publishedAt,
      expiresAt,
    } as never);

    this.logger.log(`Package created: ${created.slug} (agency=${agency.id} status=${created.status})`);
    return created;
  }

  async update(id: string, ownerId: string, dto: UpdatePackageDto): Promise<Package> {
    const pkg = await this.findById(id);
    const agency = await this.agencyService.findByOwner(ownerId);
    if (pkg.agencyId !== agency.id) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    const updated = await this.packageRepository.update(id, dto as never);
    await this.invalidate(id, pkg.slug);
    return updated;
  }

  async findById(id: string): Promise<PackageWithAgency> {
    return this.cache.getOrSet(
      CACHE_KEYS.PACKAGE(id),
      async () => {
        const pkg = await this.packageRepository.findActiveById(id);
        if (!pkg) throw ApiError.fromDefinition(Errors.PACKAGE_NOT_FOUND);
        return pkg;
      },
      PKG_TTL,
    );
  }

  async findBySlug(slug: string): Promise<PackageWithAgency> {
    return this.cache.getOrSet(
      CACHE_KEYS.PACKAGE_BY_SLUG(slug),
      async () => {
        const pkg = await this.packageRepository.findBySlug(slug);
        if (!pkg) throw ApiError.fromDefinition(Errors.PACKAGE_NOT_FOUND);
        return pkg;
      },
      PKG_TTL,
    );
  }

  /** Public discovery — delegates to the active IPackageSearchStrategy. */
  list(query: PackageQueryDto) {
    return this.search.search(query);
  }

  /** Agency-scoped discovery for the dashboard. */
  async listForOwner(ownerId: string, query: PackageQueryDto) {
    const agency = await this.agencyService.findByOwner(ownerId);
    return this.search.search({ ...query, agencyId: agency.id } as PackageQueryDto);
  }

  async remove(id: string, ownerId: string): Promise<void> {
    const pkg = await this.findById(id);
    const agency = await this.agencyService.findByOwner(ownerId);
    if (pkg.agencyId !== agency.id) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    await this.packageRepository.softDelete(id);
    await this.invalidate(id, pkg.slug);
  }

  toPublic(pkg: PackageWithAgency): PublicPackage {
    return toPublicPackage(pkg);
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private async invalidate(id: string, slug: string): Promise<void> {
    await Promise.all([
      this.cache.del(CACHE_KEYS.PACKAGE(id)),
      this.cache.del(CACHE_KEYS.PACKAGE_BY_SLUG(slug)),
    ]);
  }

  private async resolveSlug(dto: CreatePackageDto): Promise<string> {
    if (dto.slug) {
      if (await this.packageRepository.slugTaken(dto.slug)) {
        throw ApiError.fromDefinition(Errors.PACKAGE_SLUG_TAKEN);
      }
      return dto.slug;
    }
    return this.slugGenerator.generate(dto.title, (s) => this.packageRepository.slugTaken(s));
  }
}
