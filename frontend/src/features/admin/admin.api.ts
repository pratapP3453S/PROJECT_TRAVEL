import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { AdminDashboardSummary, PendingAgency } from './types';

const unwrapPaginated = <T>(items: T[], meta: unknown): Paginated<T> => ({
  items,
  meta:
    (meta as { envelope?: { meta?: Paginated<T>['meta'] } } | undefined)?.envelope?.meta ?? {
      total: items.length,
      page: 1,
      limit: items.length,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
});

/**
 * Admin endpoints — only callable when the signed-in user is ADMIN /
 * SUPER_ADMIN. The server enforces it; the client gates the routes via
 * RoleGate so we never even render the requesting components for other roles.
 */
export const adminApi = api.injectEndpoints({
  endpoints: (build) => ({
    adminDashboard: build.query<AdminDashboardSummary, void>({
      query: () => ({ url: '/admin/dashboard', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'ADMIN-DASH' }],
    }),
    adminPendingAgencies: build.query<
      Paginated<PendingAgency>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({ url: '/admin/agencies/pending', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<PendingAgency>,
      providesTags: [{ type: 'Agency', id: 'ADMIN-PENDING' }],
    }),
    adminApproveAgency: build.mutation<null, string>({
      query: (id) => ({ url: `/admin/agencies/${id}/approve`, method: 'POST' }),
      invalidatesTags: [
        { type: 'Agency', id: 'ADMIN-PENDING' },
        { type: 'Agency', id: 'ADMIN-DASH' },
        { type: 'Agency', id: 'LIST' },
      ],
    }),
    adminRejectAgency: build.mutation<null, { id: string; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/agencies/${id}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: [
        { type: 'Agency', id: 'ADMIN-PENDING' },
        { type: 'Agency', id: 'ADMIN-DASH' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useAdminDashboardQuery,
  useAdminPendingAgenciesQuery,
  useAdminApproveAgencyMutation,
  useAdminRejectAgencyMutation,
} = adminApi;
