import { Inject, Injectable, Logger } from '@nestjs/common';
import { Agency, AgencyStatus } from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { Errors } from '../../common/constants/error.constants';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { AgencyRepository } from './agency.repository';
import {
  AGENCY_SLUG_GENERATOR,
  AGENCY_VERIFICATION_POLICY,
} from './constants/agency.constants';
import { CreateAgencyDto } from './dto/create-agency.dto';
import { UpdateAgencyDto } from './dto/update-agency.dto';
import { IAgencyVerificationPolicy } from './interfaces/agency-verification-policy.interface';
import { ISlugGenerator } from './interfaces/slug-generator.interface';
import { PublicAgency, toPublicAgency } from './interfaces/agency.interface';

/**
 * AgencyService — business logic layer for agency lifecycle and lookup.
 *
 * Responsibility:
 *  Owns the rules around creating, retrieving, updating, and transitioning the
 *  status of an Agency. Translates between persistence shapes (Prisma rows)
 *  and the public API shape (PublicAgency). Enforces:
 *
 *   • One-agency-per-user — Agency.ownerId is @unique, but the explicit check
 *     here turns the duplicate into an `AGENCY_ALREADY_EXISTS` 409 instead of
 *     a Prisma constraint exception.
 *   • Slug uniqueness — delegated to ISlugGenerator (auto-derive from name)
 *     OR explicit slug from DTO when supplied.
 *   • Status transitions — delegated to IAgencyVerificationPolicy so the rules
 *     can be swapped (manual vs auto vs future KYC) per environment.
 *   • Ownership — only the owner (or an admin) may mutate an agency.
 *
 * Dependencies:
 *  - AgencyRepository                : Prisma data access
 *  - IAgencyVerificationPolicy       : initial status + allowed transitions
 *  - ISlugGenerator                  : auto-derives a unique slug from name
 *
 * Used by: AgencyController, PackageService (gate "must be VERIFIED")
 */
/** Agency profiles cached 300 s — mutations call invalidateAll() immediately. */
const AGENCY_TTL = 300;

@Injectable()
export class AgencyService {
  private readonly logger = new Logger(AgencyService.name);

  constructor(
    private readonly agencyRepository: AgencyRepository,
    private readonly cache: CacheService,
    @Inject(AGENCY_VERIFICATION_POLICY)
    private readonly verificationPolicy: IAgencyVerificationPolicy,
    @Inject(AGENCY_SLUG_GENERATOR)
    private readonly slugGenerator: ISlugGenerator,
  ) {}

  /**
   * Creates a new Agency owned by `ownerId`.
   * Called by: AgencyController.create()
   *
   * Flow:
   *  1. Reject if the user already owns an Agency (one-per-user invariant).
   *  2. Resolve the slug:
   *      - If DTO provides one, ensure it is free.
   *      - Otherwise, ISlugGenerator derives a unique slug from name.
   *  3. IAgencyVerificationPolicy.initialStatus() decides PENDING vs VERIFIED.
   *  4. Persist with all DTO fields + ownerId, slug, and computed status.
   *  5. Return the Prisma row (mapped externally via toPublic()).
   *
   * Throws:
   *  - ApiError [409] AGENCY_ALREADY_EXISTS — owner has an existing agency
   *  - ApiError [409] AGENCY_SLUG_TAKEN     — explicit DTO slug not available
   */
  async create(ownerId: string, dto: CreateAgencyDto): Promise<Agency> {
    if (await this.agencyRepository.findByOwnerId(ownerId)) {
      throw ApiError.fromDefinition(Errors.AGENCY_ALREADY_EXISTS);
    }

    const slug = await this.resolveSlug(dto);
    const status = this.verificationPolicy.initialStatus();

    const agency = await this.agencyRepository.create({
      ...dto,
      slug,
      status,
      ownerId,
    } as never);

    this.logger.log(`Agency created: ${agency.slug} (owner=${ownerId}, status=${status})`);
    return agency;
  }

  /**
   * Resolves an agency by id. Throws 404 on miss / soft-delete.
   */
  async findById(id: string): Promise<Agency> {
    return this.cache.getOrSet(
      CACHE_KEYS.AGENCY(id),
      async () => {
        const agency = await this.agencyRepository.findActiveById(id);
        if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);
        return agency;
      },
      AGENCY_TTL,
    );
  }

  async findBySlug(slug: string): Promise<Agency> {
    return this.cache.getOrSet(
      CACHE_KEYS.AGENCY_BY_SLUG(slug),
      async () => {
        const agency = await this.agencyRepository.findBySlug(slug);
        if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);
        return agency;
      },
      AGENCY_TTL,
    );
  }

  /** Resolves the caller's own agency (used by /agencies/me and inter-module gates). */
  async findByOwner(ownerId: string): Promise<Agency> {
    return this.cache.getOrSet(
      CACHE_KEYS.AGENCY_BY_OWNER(ownerId),
      async () => {
        const agency = await this.agencyRepository.findByOwnerId(ownerId);
        if (!agency) throw ApiError.fromDefinition(Errors.AGENCY_NOT_FOUND);
        return agency;
      },
      AGENCY_TTL,
    );
  }

  async findAll(query: PaginationDto, filters: { status?: string; search?: string } = {}) {
    return this.agencyRepository.findAllPaginated(query, filters);
  }

  /**
   * Updates an existing agency. Only the owner may call this.
   *
   * Throws:
   *  - ApiError [404] AGENCY_NOT_FOUND
   *  - ApiError [403] RESOURCE_OWNERSHIP_REQUIRED — caller is not the owner
   */
  async update(id: string, ownerId: string, dto: UpdateAgencyDto): Promise<Agency> {
    const agency = await this.findById(id);
    if (agency.ownerId !== ownerId) {
      throw ApiError.fromDefinition(Errors.RESOURCE_OWNERSHIP_REQUIRED);
    }
    const updated = await this.agencyRepository.update(id, dto as never);
    await this.invalidate(updated);
    return updated;
  }

  async setStatus(id: string, next: AgencyStatus): Promise<Agency> {
    const agency = await this.findById(id);
    if (!this.verificationPolicy.canTransition(agency.status, next)) {
      throw ApiError.fromDefinition(Errors.BOOKING_INVALID_STATUS_TRANSITION, {
        details: `Agency cannot move from ${agency.status} to ${next} under the active verification policy.`,
      });
    }
    const updated = await this.agencyRepository.update(id, { status: next } as never);
    await this.invalidate(updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const agency = await this.findById(id);
    await this.agencyRepository.softDelete(id);
    await this.invalidate(agency);
  }

  toPublic(agency: Agency): PublicAgency {
    return toPublicAgency(agency);
  }

  // ─── Internals ──────────────────────────────────────────────────────────

  private async invalidate(agency: Agency): Promise<void> {
    await Promise.all([
      this.cache.del(CACHE_KEYS.AGENCY(agency.id)),
      this.cache.del(CACHE_KEYS.AGENCY_BY_SLUG(agency.slug)),
      this.cache.del(CACHE_KEYS.AGENCY_BY_OWNER(agency.ownerId)),
    ]);
  }

  private async resolveSlug(dto: CreateAgencyDto): Promise<string> {
    if (dto.slug) {
      if (await this.agencyRepository.slugTaken(dto.slug)) {
        throw ApiError.fromDefinition(Errors.AGENCY_SLUG_TAKEN);
      }
      return dto.slug;
    }
    return this.slugGenerator.generate(dto.name, (s) => this.agencyRepository.slugTaken(s));
  }
}
