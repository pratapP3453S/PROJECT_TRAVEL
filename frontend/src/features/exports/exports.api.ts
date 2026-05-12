import { api } from '@/store/api/api';
import { CreateExportJobPayload, ExportJob } from './types';

const exportsApi = api.injectEndpoints({
  endpoints: (build) => ({
    requestExport: build.mutation<ExportJob, CreateExportJobPayload>({
      query: (body) => ({ url: '/exports', method: 'POST', body }),
      invalidatesTags: ['ExportJob'],
    }),

    getMyExportJobs: build.query<ExportJob[], void>({
      query: () => '/exports/me',
      providesTags: ['ExportJob'],
    }),

    getExportJob: build.query<ExportJob, string>({
      query: (id) => `/exports/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'ExportJob', id }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useRequestExportMutation,
  useGetMyExportJobsQuery,
  useGetExportJobQuery,
} = exportsApi;
