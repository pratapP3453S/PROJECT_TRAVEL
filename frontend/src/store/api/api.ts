import { createApi } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth } from './baseQuery';

/**
 * Root RTK Query API. Feature slices extend this via `injectEndpoints`,
 * keeping each domain's endpoints colocated with its types/components while
 * sharing a single cache and middleware.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Auth',
    'User',
    'Profile',
    'Post',
    'Comment',
    'Follow',
    'Agency',
    'Package',
    'Booking',
    'Review',
    'Analytics',
    'ExportJob',
    'Invoice',
  ],
  endpoints: () => ({}),
});
