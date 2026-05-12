import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type {
  Agency,
  AgencyDocument,
  AgencyDocumentType,
  CreateAgencyBody,
} from './types';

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

export const agencyApi = api.injectEndpoints({
  endpoints: (build) => ({
    agencies: build.query<Paginated<Agency>, { page?: number; search?: string } | void>({
      query: (params) => ({ url: '/agencies', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<Agency>,
      providesTags: [{ type: 'Agency', id: 'LIST' }],
    }),
    myAgency: build.query<Agency, void>({
      query: () => ({ url: '/agencies/me', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'MINE' }],
    }),
    agencyBySlug: build.query<Agency, string>({
      query: (slug) => ({ url: `/agencies/slug/${slug}`, method: 'GET' }),
      providesTags: (result) =>
        result ? [{ type: 'Agency', id: result.id }] : [{ type: 'Agency', id: 'LIST' }],
    }),
    createAgency: build.mutation<Agency, CreateAgencyBody>({
      query: (body) => ({ url: '/agencies', method: 'POST', body }),
      invalidatesTags: [
        { type: 'Agency', id: 'LIST' },
        { type: 'Agency', id: 'MINE' },
      ],
    }),
    updateAgency: build.mutation<Agency, { id: string; body: Partial<CreateAgencyBody> }>({
      query: ({ id, body }) => ({ url: `/agencies/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Agency', id: arg.id },
        { type: 'Agency', id: 'MINE' },
      ],
    }),

    // ─── Verification documents ─────────────────────────────────────────
    myAgencyDocuments: build.query<AgencyDocument[], void>({
      query: () => ({ url: '/agencies/me/documents', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'DOCS-MINE' }],
    }),
    uploadAgencyDocument: build.mutation<
      AgencyDocument,
      { type: AgencyDocumentType; fileUrl: string }
    >({
      query: (body) => ({ url: '/agencies/me/documents', method: 'POST', body }),
      invalidatesTags: [
        { type: 'Agency', id: 'DOCS-MINE' },
        { type: 'Agency', id: 'MINE' },
      ],
    }),
    agencyDocuments: build.query<AgencyDocument[], string>({
      query: (agencyId) => ({ url: `/agencies/${agencyId}/documents`, method: 'GET' }),
      providesTags: (_r, _e, agencyId) => [{ type: 'Agency', id: `DOCS-${agencyId}` }],
    }),
    reviewAgencyDocument: build.mutation<
      AgencyDocument,
      { id: string; agencyId: string; decision: 'APPROVED' | 'REJECTED'; reviewerNotes?: string }
    >({
      query: ({ id, decision, reviewerNotes }) => ({
        url: `/agencies/documents/${id}/review`,
        method: 'PATCH',
        body: { decision, reviewerNotes },
      }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Agency', id: `DOCS-${arg.agencyId}` },
        { type: 'Agency', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useAgenciesQuery,
  useMyAgencyQuery,
  useAgencyBySlugQuery,
  useCreateAgencyMutation,
  useUpdateAgencyMutation,
  useMyAgencyDocumentsQuery,
  useUploadAgencyDocumentMutation,
  useAgencyDocumentsQuery,
  useReviewAgencyDocumentMutation,
} = agencyApi;
