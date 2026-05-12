import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { Wallet, WalletTransaction } from './types';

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

export const walletApi = api.injectEndpoints({
  endpoints: (build) => ({
    myWallet: build.query<Wallet, void>({
      query: () => ({ url: '/wallet/me', method: 'GET' }),
      providesTags: [{ type: 'Booking', id: 'WALLET-ME' }],
    }),
    myWalletTransactions: build.query<
      Paginated<WalletTransaction>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({ url: '/wallet/me/transactions', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<WalletTransaction>,
      providesTags: [{ type: 'Booking', id: 'WALLET-ME-TX' }],
    }),
    agencyWallet: build.query<Wallet, void>({
      query: () => ({ url: '/wallet/agency', method: 'GET' }),
      providesTags: [{ type: 'Booking', id: 'WALLET-AGENCY' }],
    }),
    agencyWalletTransactions: build.query<
      Paginated<WalletTransaction>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/wallet/agency/transactions',
        method: 'GET',
        params: params ?? {},
      }),
      transformResponse: unwrapPaginated<WalletTransaction>,
      providesTags: [{ type: 'Booking', id: 'WALLET-AGENCY-TX' }],
    }),
    platformWallet: build.query<Wallet, void>({
      query: () => ({ url: '/wallet/platform', method: 'GET' }),
      providesTags: [{ type: 'Booking', id: 'WALLET-PLATFORM' }],
    }),
    platformWalletTransactions: build.query<
      Paginated<WalletTransaction>,
      { page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/wallet/platform/transactions',
        method: 'GET',
        params: params ?? {},
      }),
      transformResponse: unwrapPaginated<WalletTransaction>,
      providesTags: [{ type: 'Booking', id: 'WALLET-PLATFORM-TX' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useMyWalletQuery,
  useMyWalletTransactionsQuery,
  useAgencyWalletQuery,
  useAgencyWalletTransactionsQuery,
  usePlatformWalletQuery,
  usePlatformWalletTransactionsQuery,
} = walletApi;
