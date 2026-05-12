import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Button — enterprise button with:
 *  • Active-scale press feedback (native-feel on mobile / Capacitor)
 *  • Min 44px touch target on size=icon / size=sm for accessibility
 *  • Consistent focus ring, disabled state
 *  • No external runtime deps beyond class-variance-authority + @radix-ui/react-slot
 */
const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius)]',
    'text-sm font-medium',
    'transition-all duration-100',
    // Touch feedback
    'active:scale-[0.96] active:opacity-90',
    // Focus
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-ring) focus-visible:ring-offset-2',
    // Disabled
    'disabled:pointer-events-none disabled:opacity-40',
    // Prevent text selection on repeated taps
    'select-none',
  ].join(' '),
  {
    variants: {
      variant: {
        default:
          'bg-(--color-primary) text-(--color-primary-foreground) hover:bg-(--color-primary)/90 shadow-sm shadow-black/10',
        destructive:
          'bg-(--color-destructive) text-(--color-destructive-foreground) hover:bg-(--color-destructive)/90 shadow-sm shadow-black/10',
        outline:
          'border border-(--color-border) bg-(--color-background) hover:bg-(--color-accent) hover:text-(--color-accent-foreground)',
        secondary:
          'bg-(--color-secondary) text-(--color-secondary-foreground) hover:bg-(--color-secondary)/80',
        ghost:
          'hover:bg-(--color-accent) hover:text-(--color-accent-foreground)',
        link:
          'text-(--color-primary) underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 min-w-[2.25rem] rounded-md px-3 text-xs',
        lg: 'h-11 rounded-md px-8 text-base',
        icon: 'h-10 w-10 min-h-[2.75rem] min-w-[2.75rem]',
        'icon-sm': 'h-8 w-8 min-h-[2.75rem] min-w-[2.75rem] rounded-md',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
