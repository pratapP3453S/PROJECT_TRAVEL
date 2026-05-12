import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { Booking, BookingStatus, CreateBookingBody } from './types';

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

export const bookingsApi = api.injectEndpoints({
  endpoints: (build) => ({
    myBookings: build.query<Paginated<Booking>, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/bookings/mine', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<Booking>,
      providesTags: [{ type: 'Booking', id: 'MINE' }],
    }),
    agencyBookings: build.query<Paginated<Booking>, { page?: number; limit?: number } | void>({
      query: (params) => ({ url: '/bookings/agency', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<Booking>,
      providesTags: [{ type: 'Booking', id: 'AGENCY' }],
    }),
    booking: build.query<Booking, string>({
      query: (id) => ({ url: `/bookings/${id}`, method: 'GET' }),
      providesTags: (_r, _e, id) => [{ type: 'Booking', id }],
    }),
    createBooking: build.mutation<Booking, CreateBookingBody>({
      query: (body) => ({ url: '/bookings', method: 'POST', body }),
      invalidatesTags: [
        { type: 'Booking', id: 'MINE' },
        { type: 'Booking', id: 'AGENCY' },
      ],
    }),
    cancelBooking: build.mutation<Booking, string>({
      query: (id) => ({ url: `/bookings/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [
        { type: 'Booking', id },
        { type: 'Booking', id: 'MINE' },
      ],
    }),
    setBookingStatus: build.mutation<Booking, { id: string; status: BookingStatus }>({
      query: ({ id, status }) => ({ url: `/bookings/${id}/status`, method: 'PATCH', body: { status } }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Booking', id: arg.id },
        { type: 'Booking', id: 'AGENCY' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useMyBookingsQuery,
  useAgencyBookingsQuery,
  useBookingQuery,
  useCreateBookingMutation,
  useCancelBookingMutation,
  useSetBookingStatusMutation,
} = bookingsApi;
