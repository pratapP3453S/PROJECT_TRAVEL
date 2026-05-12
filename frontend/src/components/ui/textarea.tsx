import * as React from 'react';
import { cn } from '@/lib/utils';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[88px] w-full rounded-xl border border-(--color-input) bg-(--color-background)',
      'px-3.5 py-3 text-base sm:text-sm shadow-sm',
      'placeholder:text-(--color-muted-foreground)',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-ring) focus-visible:border-(--color-ring)',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'resize-none transition-colors duration-100',
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
