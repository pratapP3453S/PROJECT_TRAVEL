import {
  Wallet,
  WalletOwnerType,
  WalletTransaction,
  WalletTransactionCategory,
} from '@prisma/client';

/**
 * Public wire shape for a wallet — `Wallet.balance` is a Prisma `Decimal`
 * which serialises as a string by default; we mirror that explicitly so
 * front-end code never coerces to JS `number`.
 */
export interface PublicWallet {
  id: string;
  ownerType: WalletOwnerType;
  ownerId: string;
  balance: string;
  currency: string;
}

export interface PublicWalletTransaction {
  id: string;
  walletId: string;
  type: WalletTransaction['type'];
  category: WalletTransactionCategory;
  amount: string;          // signed
  balanceAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export function toPublicWallet(w: Wallet): PublicWallet {
  return {
    id: w.id,
    ownerType: w.ownerType,
    ownerId: w.ownerId,
    balance: w.balance.toString(),
    currency: w.currency,
  };
}

export function toPublicWalletTransaction(t: WalletTransaction): PublicWalletTransaction {
  return {
    id: t.id,
    walletId: t.walletId,
    type: t.type,
    category: t.category,
    amount: t.amount.toString(),
    balanceAfter: t.balanceAfter.toString(),
    referenceType: t.referenceType,
    referenceId: t.referenceId,
    description: t.description,
    metadata: (t.metadata as Record<string, unknown> | null) ?? null,
    createdAt: t.createdAt,
  };
}
