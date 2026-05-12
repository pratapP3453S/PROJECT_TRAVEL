/**
 * Shared types for the TripKar backend response envelope.
 *
 * Every successful response has the shape:
 *   { success, statusCode, message, data, request, timing, server, meta? }
 *
 * Every error response has the shape:
 *   { success: false, statusCode, error: { code, message, name, fields?, ... }, ... }
 *
 * RTK Query baseQuery unwraps the envelope into `data` so call sites only see
 * the payload. The full envelope can still be inspected via the `meta` slot.
 */

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiSuccess<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiFieldError {
  field: string;
  message: string;
  value?: unknown;
  constraint?: string;
}

export interface ApiErrorPayload {
  name: string;
  code: string;
  message: string;
  details?: string;
  fields?: ApiFieldError[];
}

export interface ApiErrorEnvelope {
  success: false;
  statusCode: number;
  error: ApiErrorPayload;
  timestamp?: string;
  path?: string;
}

/** Normalized error surfaced from RTK Query. */
export interface NormalizedApiError {
  status: number;
  code: string;
  name: string;
  message: string;
  fields?: ApiFieldError[];
}

export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}
