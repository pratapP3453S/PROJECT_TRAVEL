import { api } from '@/store/api/api';
import type { Payment } from './types';

export const paymentApi = api.injectEndpoints({
  endpoints: (build) => ({
    payment: build.query<Payment, string>({
      query: (id) => ({ url: `/payments/${id}`, method: 'GET' }),
      providesTags: (_r, _e, id) => [{ type: 'Booking', id: `PAY-${id}` }],
    }),
    verifyPayment: build.mutation<Payment, { id: string; payload: Record<string, unknown> }>({
      query: ({ id, payload }) => ({
        url: `/payments/${id}/verify`,
        method: 'POST',
        body: { payload },
      }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Booking', id: `PAY-${arg.id}` },
        { type: 'Agency', id: 'SUB-MINE' },
      ],
    }),
    /**
     * Mock-only test endpoint — flips a Mock payment to SUCCEEDED / FAILED.
     * The button on `/payments/checkout/[paymentId]` calls this when running
     * against the mock provider; against Stripe / Razorpay the gateway's own
     * UI replaces this step.
     */
    simulateMockWebhook: build.mutation<
      unknown,
      { paymentId: string; simulate: 'success' | 'fail'; method?: string }
    >({
      query: (body) => ({ url: '/payments/test/webhook', method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Booking', id: `PAY-${arg.paymentId}` },
        { type: 'Agency', id: 'SUB-MINE' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  usePaymentQuery,
  useVerifyPaymentMutation,
  useSimulateMockWebhookMutation,
} = paymentApi;
