import { api } from '@/store/api/api';
import {
  AgencyAnalyticsSummary,
  AnalyticsSnapshot,
  PlatformAnalyticsSummary,
} from './types';

const analyticsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getMyAgencyAnalytics: build.query<AgencyAnalyticsSummary, { days?: number }>({
      query: ({ days = 30 } = {}) => `/analytics/agency/me?days=${days}`,
      providesTags: ['Analytics'],
    }),

    getAgencyAnalytics: build.query<AgencyAnalyticsSummary, { agencyId: string; days?: number }>({
      query: ({ agencyId, days = 30 }) => `/analytics/agency/${agencyId}?days=${days}`,
      providesTags: (_r, _e, { agencyId }) => [{ type: 'Analytics', id: agencyId }],
    }),

    getPlatformAnalytics: build.query<PlatformAnalyticsSummary, { days?: number }>({
      query: ({ days = 30 } = {}) => `/analytics/platform?days=${days}`,
      providesTags: [{ type: 'Analytics', id: 'platform' }],
    }),

    getSnapshots: build.query<
      AnalyticsSnapshot[],
      { dimension: string; entityId?: string; period?: string; limit?: number }
    >({
      query: ({ dimension, entityId, period = 'monthly', limit = 12 }) => {
        const params = new URLSearchParams({ period, limit: String(limit) });
        if (entityId) params.set('entityId', entityId);
        return `/analytics/snapshots/${dimension}?${params}`;
      },
      providesTags: [{ type: 'Analytics', id: 'snapshots' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetMyAgencyAnalyticsQuery,
  useGetAgencyAnalyticsQuery,
  useGetPlatformAnalyticsQuery,
  useGetSnapshotsQuery,
} = analyticsApi;
