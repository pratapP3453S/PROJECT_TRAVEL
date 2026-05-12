import { api } from '@/store/api/api';
import type { PaymentIntent } from '@/features/payment/types';
import type { AgencySubscription, SubscriptionPlan } from './types';

export const subscriptionApi = api.injectEndpoints({
  endpoints: (build) => ({
    plans: build.query<SubscriptionPlan[], void>({
      query: () => ({ url: '/subscriptions/plans', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'PLANS' }],
    }),
    mySubscription: build.query<AgencySubscription | null, void>({
      query: () => ({ url: '/subscriptions/me', method: 'GET' }),
      providesTags: [{ type: 'Agency', id: 'SUB-MINE' }],
    }),
    startCheckout: build.mutation<PaymentIntent, { planId: string }>({
      query: (body) => ({ url: '/subscriptions/checkout', method: 'POST', body }),
      invalidatesTags: [{ type: 'Agency', id: 'SUB-MINE' }],
    }),
    cancelSubscription: build.mutation<AgencySubscription, string>({
      query: (id) => ({ url: `/subscriptions/${id}`, method: 'DELETE' }),
      invalidatesTags: [{ type: 'Agency', id: 'SUB-MINE' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  usePlansQuery,
  useMySubscriptionQuery,
  useStartCheckoutMutation,
  useCancelSubscriptionMutation,
} = subscriptionApi;
