/**
 * Toast — minimal client-side notification interface.
 *
 * Concentrating toast triggers behind a single helper means swapping the
 * underlying library (sonner, react-hot-toast, the platform's `Notification`
 * API) is a single-file change. Today: dispatches a Redux UI action that the
 * `<Toaster/>` component renders. Tomorrow: route through any provider.
 */
import type { AppDispatch } from '@/store/store';
import { uiActions } from '@/features/ui/ui.slice';

type Variant = 'default' | 'success' | 'destructive';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: Variant;
}

/** Dispatcher-bound toast — pass a Redux dispatch in. */
export function toast(dispatch: AppDispatch, input: ToastInput): void {
  dispatch(uiActions.pushToast(input));
}

/** Common pre-set: derives a sensible message from an RTK-Query error envelope. */
export function toastError(
  dispatch: AppDispatch,
  err: unknown,
  fallback = 'Something went wrong.',
): void {
  const message = (err as { message?: string } | undefined)?.message ?? fallback;
  toast(dispatch, { title: message, variant: 'destructive' });
}
