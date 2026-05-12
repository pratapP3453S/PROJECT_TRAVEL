import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { Comment, CreatePostBody, Post } from './types';

interface FeedParams {
  page?: number;
  limit?: number;
  hashtag?: string;
}

/** Pagination meta lives on `response.meta.envelope` — wrap to expose `Paginated<T>`. */
function withMeta<T>(items: T[], envelope: { meta?: Paginated<T>['meta'] }): Paginated<T> {
  return {
    items,
    meta: envelope.meta ?? {
      total: items.length,
      page: 1,
      limit: items.length,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };
}

export const postsApi = api.injectEndpoints({
  endpoints: (build) => ({
    feed: build.query<Paginated<Post>, FeedParams>({
      query: ({ page = 1, limit = 10, hashtag } = {}) => ({
        url: '/posts/feed',
        method: 'GET',
        params: { page, limit, ...(hashtag ? { hashtag } : {}) },
      }),
      transformResponse: (items: Post[], meta) =>
        withMeta(items, { meta: (meta as { envelope?: { meta?: Paginated<Post>['meta'] } })?.envelope?.meta }),
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((p) => ({ type: 'Post' as const, id: p.id })),
              { type: 'Post' as const, id: 'LIST' },
            ]
          : [{ type: 'Post' as const, id: 'LIST' }],
    }),

    timeline: build.query<Paginated<Post>, FeedParams>({
      query: ({ page = 1, limit = 10 } = {}) => ({
        url: '/posts/timeline',
        method: 'GET',
        params: { page, limit },
      }),
      transformResponse: (items: Post[], meta) =>
        withMeta(items, { meta: (meta as { envelope?: { meta?: Paginated<Post>['meta'] } })?.envelope?.meta }),
      providesTags: [{ type: 'Post', id: 'TIMELINE' }],
    }),

    postsByAuthor: build.query<Paginated<Post>, { userId: string; page?: number; limit?: number }>({
      query: ({ userId, page = 1, limit = 10 }) => ({
        url: `/posts/users/${userId}`,
        method: 'GET',
        params: { page, limit },
      }),
      transformResponse: (items: Post[], meta) =>
        withMeta(items, { meta: (meta as { envelope?: { meta?: Paginated<Post>['meta'] } })?.envelope?.meta }),
      providesTags: (_r, _e, arg) => [{ type: 'Post', id: `AUTHOR-${arg.userId}` }],
    }),

    post: build.query<Post, string>({
      query: (id) => ({ url: `/posts/${id}`, method: 'GET' }),
      providesTags: (_r, _e, id) => [{ type: 'Post', id }],
    }),

    createPost: build.mutation<Post, CreatePostBody>({
      query: (body) => ({ url: '/posts', method: 'POST', body }),
      invalidatesTags: [
        { type: 'Post', id: 'LIST' },
        { type: 'Post', id: 'TIMELINE' },
      ],
    }),

    deletePost: build.mutation<null, string>({
      query: (id) => ({ url: `/posts/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Post', id }, { type: 'Post', id: 'LIST' }],
    }),

    likePost: build.mutation<null, string>({
      query: (id) => ({ url: `/posts/${id}/like`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Post', id }],
    }),

    unlikePost: build.mutation<null, string>({
      query: (id) => ({ url: `/posts/${id}/like`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Post', id }],
    }),

    comments: build.query<Paginated<Comment>, { postId: string; page?: number; limit?: number }>({
      query: ({ postId, page = 1, limit = 20 }) => ({
        url: `/posts/${postId}/comments`,
        method: 'GET',
        params: { page, limit },
      }),
      transformResponse: (items: Comment[], meta) =>
        withMeta(items, { meta: (meta as { envelope?: { meta?: Paginated<Comment>['meta'] } })?.envelope?.meta }),
      providesTags: (_r, _e, arg) => [{ type: 'Comment', id: arg.postId }],
    }),

    addComment: build.mutation<Comment, { postId: string; content: string; parentId?: string }>({
      query: ({ postId, ...body }) => ({
        url: `/posts/${postId}/comments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Comment', id: arg.postId },
        { type: 'Post', id: arg.postId },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useFeedQuery,
  useTimelineQuery,
  usePostsByAuthorQuery,
  usePostQuery,
  useCreatePostMutation,
  useDeletePostMutation,
  useLikePostMutation,
  useUnlikePostMutation,
  useCommentsQuery,
  useAddCommentMutation,
} = postsApi;
