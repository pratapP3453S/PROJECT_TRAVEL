import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors select-none',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-(--color-primary) text-(--color-primary-foreground)',
        secondary:
          'border-transparent bg-(--color-secondary) text-(--color-secondary-foreground)',
        outline:
          'border-(--color-border) text-(--color-foreground)',
        destructive:
          'border-transparent bg-(--color-destructive)/15 text-(--color-destructive) border-destructive/20',
        success:
          'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
        warning:
          'border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400',
        info:
          'border-transparent bg-sky-500/15 text-sky-700 dark:text-sky-400',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
