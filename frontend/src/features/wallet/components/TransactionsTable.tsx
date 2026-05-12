import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatINR, timeAgo } from '@/lib/utils';
import { CATEGORY_LABELS, type WalletTransaction } from '../types';

interface Props {
  items?: WalletTransaction[];
  isLoading?: boolean;
}

export function TransactionsTable({ items, isLoading }: Props) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (!items?.length) {
    return (
      <p className="rounded-lg border border-dashed p-10 text-center text-sm text-(--color-muted-foreground)">
        No transactions yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((tx) => {
        const credit = tx.type === 'CREDIT';
        const Icon = credit ? ArrowDownRight : ArrowUpRight;
        return (
          <Card key={tx.id}>
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    credit
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : 'bg-(--color-destructive)/15 text-(--color-destructive)',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="space-y-1">
                  <p className="font-medium">{CATEGORY_LABELS[tx.category]}</p>
                  {tx.description && (
                    <p className="text-xs text-(--color-muted-foreground)">{tx.description}</p>
                  )}
                  <p className="text-[10px] uppercase tracking-wider text-(--color-muted-foreground)">
                    {timeAgo(tx.createdAt)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p
                  className={cn(
                    'font-semibold',
                    credit ? 'text-emerald-600' : 'text-(--color-destructive)',
                  )}
                >
                  {credit ? '+' : ''}
                  {formatINR(tx.amount)}
                </p>
                <Badge variant="outline" className="text-[10px]">
                  bal {formatINR(tx.balanceAfter)}
                </Badge>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
