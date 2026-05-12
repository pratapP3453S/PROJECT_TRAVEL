import { cn } from '@/lib/utils';

/**
 * Container — centered page wrapper.
 * On mobile: 16px side padding so content never touches the viewport edge.
 * On desktop: max-width 6xl, centred, with 32px side padding.
 */
export function Container({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-6 lg:py-8', className)}
      {...props}
    />
  );
}
