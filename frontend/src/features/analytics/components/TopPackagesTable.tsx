'use client';

import { Star } from 'lucide-react';
import { PackagePerformance } from '../types';
import { formatINR } from '@/lib/utils';

interface Props {
  packages: PackagePerformance[];
}

export function TopPackagesTable({ packages }: Props) {
  if (packages.length === 0) {
    return <p className="text-sm text-(--color-muted-foreground)">No package data yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-(--color-border) text-(--color-muted-foreground) text-xs uppercase">
            <th className="pb-2 text-left font-medium">Package</th>
            <th className="pb-2 text-right font-medium">Bookings</th>
            <th className="pb-2 text-right font-medium">Revenue</th>
            <th className="pb-2 text-right font-medium">Rating</th>
          </tr>
        </thead>
        <tbody>
          {packages.map((p) => (
            <tr key={p.packageId} className="border-b border-(--color-border)/50 last:border-0">
              <td className="py-2.5 pr-4 font-medium max-w-[200px] truncate">{p.title}</td>
              <td className="py-2.5 text-right tabular-nums">{p.totalBookings}</td>
              <td className="py-2.5 text-right tabular-nums">{formatINR(p.totalRevenue)}</td>
              <td className="py-2.5 text-right">
                {p.avgRating != null ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                    {p.avgRating.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-(--color-muted-foreground)">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
