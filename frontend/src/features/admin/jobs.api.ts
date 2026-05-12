import { api } from '@/store/api/api';

export interface QueueStatus {
  name: string;
  counts: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  };
}

export interface FailedJob {
  queue: string;
  jobId: string;
  name: string;
  failedReason?: string;
  attemptsMade: number;
  data: unknown;
}

export const adminJobsApi = api.injectEndpoints({
  endpoints: (build) => ({
    queueStatus: build.query<QueueStatus[], void>({
      query: () => ({ url: '/admin/queues/status', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'QUEUE-STATUS' }],
    }),
    failedJobs: build.query<FailedJob[], { perQueue?: number } | void>({
      query: (params) => ({ url: '/admin/queues/failed', method: 'GET', params: params ?? {} }),
      providesTags: [{ type: 'Agency', id: 'QUEUE-FAILED' }],
    }),
    retryJob: build.mutation<unknown, { queue: string; jobId: string }>({
      query: ({ queue, jobId }) => ({
        url: `/admin/queues/${queue}/retry/${jobId}`,
        method: 'POST',
      }),
      invalidatesTags: [
        { type: 'Agency', id: 'QUEUE-STATUS' },
        { type: 'Agency', id: 'QUEUE-FAILED' },
      ],
    }),
    triggerSubscriptionDeduction: build.mutation<{ enqueued: number }, void>({
      query: () => ({ url: '/admin/jobs/test/subscription-deduction', method: 'POST' }),
      invalidatesTags: [{ type: 'Agency', id: 'QUEUE-STATUS' }],
    }),
    triggerPackageExpiration: build.mutation<{ enqueued: 1 }, void>({
      query: () => ({ url: '/admin/jobs/test/package-expiration', method: 'POST' }),
      invalidatesTags: [{ type: 'Agency', id: 'QUEUE-STATUS' }],
    }),
    triggerWalletSettlement: build.mutation<unknown, void>({
      query: () => ({ url: '/admin/jobs/test/wallet-settlement', method: 'POST' }),
      invalidatesTags: [
        { type: 'Agency', id: 'QUEUE-STATUS' },
        { type: 'Booking', id: 'WALLET-PLATFORM' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useQueueStatusQuery,
  useFailedJobsQuery,
  useRetryJobMutation,
  useTriggerSubscriptionDeductionMutation,
  useTriggerPackageExpirationMutation,
  useTriggerWalletSettlementMutation,
} = adminJobsApi;
