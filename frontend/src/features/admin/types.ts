import type { Agency, AgencyDocument } from '@/features/agency/types';
import type { PublicUser } from '@/features/auth/types';

/** Top-line counts for the admin dashboard. */
export interface AdminDashboardSummary {
  users: { total: number };
  agencies: { total: number; pending: number };
  packages: { total: number; published: number };
  bookings: { total: number; pending: number };
}

/** Agency row enriched with owner mini-profile + documents (for the queue). */
export interface PendingAgency extends Agency {
  owner: Pick<PublicUser, 'id' | 'email' | 'firstName' | 'lastName' | 'avatar'>;
  documents: AgencyDocument[];
}
