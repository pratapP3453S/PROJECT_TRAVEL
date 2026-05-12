import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Input — min-height 44px for accessible touch targets (WCAG 2.5.5 / Apple HIG).
 * Rounded-xl matches the card aesthetic across themes.
 */
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-11 w-full rounded-xl border border-(--color-input) bg-(--color-background)',
        'px-3.5 py-2 text-sm shadow-sm',
        'transition-colors duration-100',
        'placeholder:text-(--color-muted-foreground)',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-ring) focus-visible:border-(--color-ring)',
        'disabled:cursor-not-allowed disabled:opacity-50',
        // Mobile: prevent iOS zoom on focus (font-size >= 16px)
        'text-base sm:text-sm',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
