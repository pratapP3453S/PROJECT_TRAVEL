import { api } from '@/store/api/api';

const invoicesApi = api.injectEndpoints({
  endpoints: (build) => ({
    requestInvoice: build.mutation<{ jobId: string }, string>({
      query: (bookingId) => ({
        url: `/invoices/bookings/${bookingId}`,
        method: 'POST',
      }),
      invalidatesTags: ['Invoice'],
    }),
  }),
  overrideExisting: false,
});

export const { useRequestInvoiceMutation } = invoicesApi;
