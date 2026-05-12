import { Wallet as WalletIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { formatINR } from '@/lib/utils';
import type { Wallet } from '../types';

interface Props {
  wallet: Wallet;
  label: string;
  description?: string;
}

/**
 * WalletCard — single big-balance card used on every wallet page.
 *
 * Pure presentation; no API call. The owning page hands in the wallet so it
 * can also render the matching transactions table beside it.
 */
export function WalletCard({ wallet, label, description }: Props) {
  return (
    <Card>
      <CardContent className="space-y-2 p-6">
        <div className="flex items-center gap-2 text-(--color-muted-foreground)">
          <WalletIcon className="h-4 w-4" />
          <span className="text-xs uppercase tracking-wide">{label}</span>
        </div>
        <p className="text-3xl font-bold text-(--color-primary)">{formatINR(wallet.balance)}</p>
        {description && (
          <p className="text-xs text-(--color-muted-foreground)">{description}</p>
        )}
        <p className="text-[10px] uppercase tracking-wider text-(--color-muted-foreground)">
          {wallet.currency} • {wallet.ownerType.toLowerCase()}
        </p>
      </CardContent>
    </Card>
  );
}
