'use client';

import { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  sub?: string;
  trend?: 'up' | 'down' | 'neutral';
}

export function StatCard({ icon: Icon, label, value, sub, trend }: StatCardProps) {
  const trendColor =
    trend === 'up'
      ? 'text-green-600'
      : trend === 'down'
        ? 'text-(--color-destructive)'
        : 'text-(--color-muted-foreground)';

  return (
    <Card>
      <CardContent className="space-y-2 p-5">
        <div className="flex items-center gap-2 text-(--color-muted-foreground)">
          <Icon className="h-4 w-4" />
          <span className="text-xs uppercase tracking-wide">{label}</span>
        </div>
        <p className="text-3xl font-bold">{value}</p>
        {sub && <p className={`text-xs ${trendColor}`}>{sub}</p>}
      </CardContent>
    </Card>
  );
}
