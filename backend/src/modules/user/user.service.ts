import { Injectable, Logger } from '@nestjs/common';
import { User } from '@prisma/client';
import { ApiError } from '../../common/errors/api.error';
import { CACHE_KEYS } from '../../common/constants/app.constants';
import { CacheService } from '../../shared/services/cache.service';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PublicUserProfile } from './interfaces/user.interface';
import { UserRepository } from './user.repository';

/**
 * UserService — user profile reads, updates, and soft-deletion.
 *
 * Caching strategy:
 *
 *  READ  (findById)
 *    Cache-aside via getOrSet(). Key: user:{id}, TTL: 300 s.
 *    Cache miss → DB query → populate cache → return.
 *    Cache hit  → return immediately (zero DB queries).
 *
 *  WRITE (update) — write-through pattern
 *    1. Apply DB update.
 *    2. Map fresh result to PublicUserProfile.
 *    3. Write the fresh profile back into cache immediately (same TTL).
 *    4. Also bust the email-indexed key in case the email was changed.
 *    → Next read for this user is instantly served from the warm cache.
 *    → No extra DB round-trip on the request that follows an update.
 *
 *  DELETE (remove)
 *    Evict both cache keys so a subsequent read correctly returns 404.
 *
 *  All cache errors are swallowed by CacheService — Redis outage never
 *  crashes the API; requests fall through to the DB transparently.
 */
@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  /** Profile TTL: 5 minutes. Mutations re-SET (not just delete) the key. */
  private readonly USER_TTL = 300;

  constructor(
    private readonly userRepository: UserRepository,
    private readonly cache: CacheService,
  ) {}

  // ── Reads ───────────────────────────────────────────────────────────────

  /**
   * GET /users/me  |  GET /users/:id
   *
   * Cache-aside: checks Redis first, falls back to DB on miss.
   * The cached value is the full PublicUserProfile (no sensitive fields).
   */
  async findById(id: string): Promise<PublicUserProfile> {
    return this.cache.getOrSet(
      CACHE_KEYS.USER(id),
      async () => {
        const user = await this.userRepository.findById(id);
        if (!user || user.deletedAt) throw ApiError.userNotFound();
        return this.toPublicProfile(user);
      },
      this.USER_TTL,
    );
  }

  /**
   * GET /users  (admin-only paginated list)
   *
   * Not cached — admin lists vary by filter/page and are low-frequency.
   */
  async findAll(
    query: PaginationDto,
    filters: { role?: string; status?: string; search?: string } = {},
  ) {
    const { items, meta } = await this.userRepository.findAllPaginated(query, filters);
    return { items: items.map((u) => this.toPublicProfile(u)), meta };
  }

  // ── Writes ──────────────────────────────────────────────────────────────

  /**
   * PATCH /users/me  |  PATCH /users/:id
   *
   * Write-through: after persisting, the fresh profile is immediately
   * written back into Redis so the very next GET is served from cache.
   *
   * Why write-through and not just del()?
   *   del()          → next read misses cache → one extra DB round-trip.
   *   write-through  → next read hits cache   → zero extra DB round-trips.
   *
   * Additionally busts USER_BY_EMAIL if the address changed (auth lookups
   * use that key; a stale entry would let the old email resolve a session).
   */
  async update(userId: string, dto: UpdateUserDto): Promise<PublicUserProfile> {
    const existing = await this.userRepository.findById(userId);
    if (!existing || existing.deletedAt) throw ApiError.userNotFound();

    const updated = await this.userRepository.update(userId, dto as Partial<User>);
    const fresh = this.toPublicProfile(updated);

    await Promise.all([
      // Write-through — warm the cache with fresh data immediately
      this.cache.set(CACHE_KEYS.USER(userId), fresh, this.USER_TTL),
      // Bust old email-indexed key only if the email actually changed
      existing.email !== updated.email
        ? this.cache.del(CACHE_KEYS.USER_BY_EMAIL(existing.email))
        : Promise.resolve(),
    ]);

    this.logger.log(`User updated + cache refreshed: ${userId}`);
    return fresh;
  }

  /**
   * DELETE /users/:id  (soft-delete, SuperAdmin only)
   *
   * Evicts both cache keys so subsequent reads correctly return 404
   * instead of serving the cached (now-stale) profile.
   */
  async remove(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user || user.deletedAt) throw ApiError.userNotFound();

    await this.userRepository.softDelete(userId);

    await Promise.all([
      this.cache.del(CACHE_KEYS.USER(userId)),
      this.cache.del(CACHE_KEYS.USER_BY_EMAIL(user.email)),
    ]);

    this.logger.log(`User soft-deleted + cache evicted: ${userId}`);
  }

  // ── Internal ────────────────────────────────────────────────────────────

  /**
   * Single source of truth for what goes into the cache and what the API returns.
   * Adding a new public field = one line here; cache + controller update for free.
   *
   * Excluded: password, refreshToken, passwordResetToken, passwordResetExpiry,
   * failedLoginAttempts, lockedUntil.
   */
  private toPublicProfile(user: User): PublicUserProfile {
    return {
      id: user.id,
      email: user.email,
      username: user.username ?? null,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? null,
      avatar: user.avatar ?? null,
      bio: user.bio ?? null,
      location: user.location ?? null,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
