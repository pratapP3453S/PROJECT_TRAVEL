import { Package } from '@prisma/client';
import { PaginatedFindResult } from '../../../database/repositories/base.repository';
import { PackageQueryDto } from '../dto/package-query.dto';

/**
 * IPackageSearchStrategy — owns the implementation of package discovery.
 *
 * Why a strategy?
 *  Today: Prisma `findMany` with `where` + counter (sufficient for hundreds
 *  of thousands of rows). Tomorrow: Elastic / Typesense / Meilisearch with
 *  text relevance, geo, faceting. Concentrating discovery behind an interface
 *  lets PackageService stay search-engine agnostic and lets us A/B between
 *  engines via env switch.
 */
export interface IPackageSearchStrategy {
  /** Paginated list with filters; result includes the paginated meta envelope. */
  search(query: PackageQueryDto): Promise<PaginatedFindResult<Package>>;
}
