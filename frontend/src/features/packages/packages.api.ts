import { api } from '@/store/api/api';
import type { Paginated } from '@/lib/types/api';
import type { CreatePackageBody, Package, PackageQuery } from './types';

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

export const packagesApi = api.injectEndpoints({
  endpoints: (build) => ({
    packages: build.query<Paginated<Package>, PackageQuery | void>({
      query: (params) => ({ url: '/packages', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<Package>,
      providesTags: (result) =>
        result
          ? [
              ...result.items.map((p) => ({ type: 'Package' as const, id: p.id })),
              { type: 'Package' as const, id: 'LIST' },
            ]
          : [{ type: 'Package' as const, id: 'LIST' }],
    }),

    myAgencyPackages: build.query<Paginated<Package>, PackageQuery | void>({
      query: (params) => ({ url: '/packages/mine', method: 'GET', params: params ?? {} }),
      transformResponse: unwrapPaginated<Package>,
      providesTags: [{ type: 'Package', id: 'MINE' }],
    }),

    package: build.query<Package, string>({
      query: (id) => ({ url: `/packages/${id}`, method: 'GET' }),
      providesTags: (_r, _e, id) => [{ type: 'Package', id }],
    }),

    packageBySlug: build.query<Package, string>({
      query: (slug) => ({ url: `/packages/slug/${slug}`, method: 'GET' }),
      providesTags: (result) =>
        result ? [{ type: 'Package', id: result.id }] : [{ type: 'Package', id: 'LIST' }],
    }),

    createPackage: build.mutation<Package, CreatePackageBody>({
      query: (body) => ({ url: '/packages', method: 'POST', body }),
      invalidatesTags: [
        { type: 'Package', id: 'LIST' },
        { type: 'Package', id: 'MINE' },
      ],
    }),

    updatePackage: build.mutation<Package, { id: string; body: Partial<CreatePackageBody> }>({
      query: ({ id, body }) => ({ url: `/packages/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, arg) => [
        { type: 'Package', id: arg.id },
        { type: 'Package', id: 'MINE' },
      ],
    }),

    deletePackage: build.mutation<null, string>({
      query: (id) => ({ url: `/packages/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [
        { type: 'Package', id },
        { type: 'Package', id: 'LIST' },
        { type: 'Package', id: 'MINE' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  usePackagesQuery,
  useMyAgencyPackagesQuery,
  usePackageQuery,
  usePackageBySlugQuery,
  useCreatePackageMutation,
  useUpdatePackageMutation,
  useDeletePackageMutation,
} = packagesApi;
