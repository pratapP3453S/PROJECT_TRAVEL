'use client';

import { BookingTrend } from '../types';
import { formatINR } from '@/lib/utils';

interface Props {
  trends: BookingTrend[];
  currency?: string;
}

/**
 * Lightweight SVG bar chart — no external chart library dependency.
 * For production, swap in Recharts or Chart.js inside the same interface.
 */
export function BookingTrendChart({ trends, currency = 'INR' }: Props) {
  if (trends.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-(--color-muted-foreground)">
        No booking data for this period.
      </div>
    );
  }

  const maxRevenue = Math.max(...trends.map((t) => t.revenue), 1);
  const maxCount = Math.max(...trends.map((t) => t.count), 1);
  const barW = Math.max(8, Math.floor(480 / trends.length) - 4);

  return (
    <div className="space-y-4">
      {/* Revenue bars */}
      <div>
        <p className="mb-2 text-xs font-medium text-(--color-muted-foreground) uppercase tracking-wide">
          Revenue (last {trends.length} days)
        </p>
        <div className="flex items-end gap-1 h-32 overflow-x-auto pb-2">
          {trends.map((t) => {
            const h = Math.round((t.revenue / maxRevenue) * 112);
            return (
              <div key={t.date} className="group relative flex flex-col items-center" style={{ minWidth: barW }}>
                <div
                  className="w-full rounded-t bg-(--color-primary) opacity-80 group-hover:opacity-100 transition-opacity"
                  style={{ height: h || 2 }}
                  title={`${t.date}: ${formatINR(t.revenue)}`}
                />
                {/* tooltip */}
                <div className="absolute bottom-full mb-1 hidden group-hover:block bg-(--color-card) border border-(--color-border) rounded px-2 py-1 text-xs whitespace-nowrap z-10 shadow">
                  <div className="font-medium">{t.date}</div>
                  <div>{formatINR(t.revenue)}</div>
                  <div>{t.count} booking{t.count !== 1 ? 's' : ''}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] text-(--color-muted-foreground) mt-1">
          <span>{trends[0]?.date}</span>
          <span>{trends[trends.length - 1]?.date}</span>
        </div>
      </div>

      {/* Bookings count mini-bars */}
      <div>
        <p className="mb-2 text-xs font-medium text-(--color-muted-foreground) uppercase tracking-wide">
          Booking count
        </p>
        <div className="flex items-end gap-1 h-10 overflow-x-auto">
          {trends.map((t) => {
            const h = Math.round((t.count / maxCount) * 36);
            return (
              <div
                key={t.date}
                className="rounded-t bg-(--color-primary) opacity-50"
                style={{ minWidth: barW, height: h || 2 }}
                title={`${t.date}: ${t.count} bookings`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
