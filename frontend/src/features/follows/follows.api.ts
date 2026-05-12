import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { PostAuthor } from '@/features/posts/types';

interface FollowEdge {
  id: string;
  follower?: PostAuthor;
  following?: PostAuthor;
  createdAt: string;
}

export const followsApi = api.injectEndpoints({
  endpoints: (build) => ({
    follow: build.mutation<null, string>({
      query: (userId) => ({ url: `/users/${userId}/follow`, method: 'POST' }),
      invalidatesTags: (_r, _e, userId) => [
        { type: 'Follow', id: userId },
        { type: 'Post', id: 'TIMELINE' },
      ],
    }),
    unfollow: build.mutation<null, string>({
      query: (userId) => ({ url: `/users/${userId}/follow`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, userId) => [
        { type: 'Follow', id: userId },
        { type: 'Post', id: 'TIMELINE' },
      ],
    }),
    followers: build.query<Paginated<FollowEdge>, { userId: string; page?: number }>({
      query: ({ userId, page = 1 }) => ({
        url: `/users/${userId}/followers`,
        method: 'GET',
        params: { page },
      }),
      providesTags: (_r, _e, arg) => [{ type: 'Follow', id: `followers-${arg.userId}` }],
    }),
    following: build.query<Paginated<FollowEdge>, { userId: string; page?: number }>({
      query: ({ userId, page = 1 }) => ({
        url: `/users/${userId}/following`,
        method: 'GET',
        params: { page },
      }),
      providesTags: (_r, _e, arg) => [{ type: 'Follow', id: `following-${arg.userId}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useFollowMutation,
  useUnfollowMutation,
  useFollowersQuery,
  useFollowingQuery,
} = followsApi;
