import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { CreateReviewBody, Review, ReviewTarget } from './types';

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

export const reviewsApi = api.injectEndpoints({
  endpoints: (build) => ({
    reviews: build.query<Paginated<Review>, { targetType: ReviewTarget; targetId: string; page?: number }>({
      query: ({ targetType, targetId, page = 1 }) => ({
        url: `/reviews/${targetType}/${targetId}`,
        method: 'GET',
        params: { page },
      }),
      transformResponse: unwrapPaginated<Review>,
      providesTags: (_r, _e, arg) => [{ type: 'Review', id: `${arg.targetType}-${arg.targetId}` }],
    }),
    createReview: build.mutation<Review, CreateReviewBody>({
      query: (body) => ({ url: '/reviews', method: 'POST', body }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Review', id: `${arg.targetType}-${arg.targetId}` },
        { type: 'Package', id: arg.targetId },
        { type: 'Agency', id: arg.targetId },
      ],
    }),
  }),
  overrideExisting: false,
});

export const { useReviewsQuery, useCreateReviewMutation } = reviewsApi;
