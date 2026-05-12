'use client';

import { Check, Crown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn, formatINR } from '@/lib/utils';
import type { SubscriptionPlan } from '../types';

interface Props {
  plan: SubscriptionPlan;
  /** Bullets shown under the price — caller decides which features matter. */
  features: string[];
  isCurrent?: boolean;
  isFeatured?: boolean;
  isLoading?: boolean;
  onSelect?: (plan: SubscriptionPlan) => void;
}

/**
 * PlanCard — single tier card on the pricing page.
 *
 * Pure presentation. The parent owns selection state (so the same card
 * renders in /subscriptions/plans, /agency/subscription, and the upsell
 * banner without each one re-deriving the click handler).
 */
export function PlanCard({
  plan,
  features,
  isCurrent = false,
  isFeatured = false,
  isLoading = false,
  onSelect,
}: Props) {
  const priceLabel =
    Number(plan.price) === 0 ? 'Custom' : `${formatINR(plan.price)} / ${plan.durationDays}d`;

  return (
    <Card
      className={cn(
        'flex h-full flex-col transition-shadow',
        isFeatured && 'border-(--color-primary) shadow-md',
      )}
    >
      <CardContent className="flex flex-1 flex-col gap-4 p-6">
        <header className="space-y-1">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold">{plan.name}</h3>
            {isFeatured && (
              <Badge variant="default">
                <Crown className="mr-1 h-3 w-3" /> Popular
              </Badge>
            )}
            {isCurrent && <Badge variant="success">Current</Badge>}
          </div>
          {plan.description && (
            <p className="text-sm text-(--color-muted-foreground)">{plan.description}</p>
          )}
        </header>

        <div className="space-y-1">
          <p className="text-3xl font-bold text-(--color-primary)">{priceLabel}</p>
          {Number(plan.price) > 0 && (
            <p className="text-xs text-(--color-muted-foreground)">
              {plan.commissionPercent}% booking commission
            </p>
          )}
        </div>

        <ul className="space-y-2 text-sm">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-(--color-primary)" />
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-4">
          {onSelect && (
            <Button
              className="w-full"
              variant={isFeatured ? 'default' : 'outline'}
              onClick={() => onSelect(plan)}
              disabled={isCurrent || isLoading || Number(plan.price) === 0}
            >
              {isCurrent
                ? 'Active'
                : Number(plan.price) === 0
                  ? 'Contact sales'
                  : 'Choose plan'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Suggested per-plan feature bullet sets — keeps the page readable. */
export function defaultFeatureBulletsFor(plan: SubscriptionPlan): string[] {
  const max =
    plan.maxActivePackages === -1 ? 'Unlimited active packages' : `Up to ${plan.maxActivePackages} active packages`;
  const cooldown =
    plan.packageUploadCooldownHours === 0
      ? 'No upload cooldown'
      : `${Math.round(plan.packageUploadCooldownHours / 24)}-day upload cooldown`;
  const lifecycle = `Packages live for ${plan.packageActiveDays} days`;
  const commission = `${plan.commissionPercent}% booking commission`;
  return [max, cooldown, lifecycle, commission];
}
