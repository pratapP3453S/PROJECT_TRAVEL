'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { uiActions } from '@/features/ui/ui.slice';
import { cn } from '@/lib/utils';

const AUTO_DISMISS_MS = 4500;

interface ToastItemProps {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'destructive';
  onDismiss: (id: string) => void;
}

function ToastItem({ id, title, description, variant = 'default', onDismiss }: ToastItemProps) {
  const [progress, setProgress] = useState(100);
  const startRef = useRef(Date.now());
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const tick = () => {
      const elapsed = Date.now() - startRef.current;
      const remaining = Math.max(0, 100 - (elapsed / AUTO_DISMISS_MS) * 100);
      setProgress(remaining);
      if (remaining > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    const timer = setTimeout(() => onDismiss(id), AUTO_DISMISS_MS);
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(timer);
    };
  }, [id, onDismiss]);

  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'destructive'
        ? XCircle
        : Info;

  const accent =
    variant === 'success'
      ? 'text-emerald-500'
      : variant === 'destructive'
        ? 'text-rose-500'
        : 'text-(--color-primary)';

  const progressColor =
    variant === 'success'
      ? 'bg-emerald-500'
      : variant === 'destructive'
        ? 'bg-rose-500'
        : 'bg-(--color-primary)';

  const borderColor =
    variant === 'success'
      ? 'border-emerald-500/30'
      : variant === 'destructive'
        ? 'border-rose-500/30'
        : 'border-(--color-border)';

  return (
    <motion.div
      layout
      initial={{ y: 80, opacity: 0, scale: 0.92 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 20, opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', damping: 22, stiffness: 300 }}
      className={cn(
        'relative w-full overflow-hidden rounded-2xl border bg-(--color-card) shadow-xl shadow-black/10',
        borderColor,
      )}
      role="alert"
      aria-live="assertive"
    >
      {/* Progress bar */}
      <div
        className={cn('absolute inset-x-0 top-0 h-0.5 origin-left transition-none', progressColor)}
        style={{ transform: `scaleX(${progress / 100})` }}
      />

      <div className="flex items-start gap-3 px-4 py-3.5">
        {/* Icon */}
        <div className={cn('mt-0.5 shrink-0', accent)}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-(--color-foreground)">{title}</p>
          {description && (
            <p className="mt-0.5 text-xs leading-relaxed text-(--color-muted-foreground)">
              {description}
            </p>
          )}
        </div>

        {/* Close */}
        <button
          onClick={() => onDismiss(id)}
          className="ml-1 mt-0.5 shrink-0 rounded-full p-1 text-(--color-muted-foreground) transition-colors hover:bg-(--color-accent) hover:text-(--color-foreground) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-ring)"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Toaster — bottom-center stack, slide-up Framer Motion.
 * Mobile: full width with 16px inset + safe-area bottom.
 * Desktop: 400px max-width centered.
 */
export function Toaster() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  const dispatch = useAppDispatch();
  const dismiss = (id: string) => dispatch(uiActions.dismissToast(id));

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[9999] flex flex-col items-center gap-2 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+4.5rem)] sm:pb-4"
      aria-label="Notifications"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {[...toasts].reverse().map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-sm sm:max-w-md">
            <ToastItem
              id={t.id}
              title={t.title}
              description={t.description}
              variant={t.variant}
              onDismiss={dismiss}
            />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
