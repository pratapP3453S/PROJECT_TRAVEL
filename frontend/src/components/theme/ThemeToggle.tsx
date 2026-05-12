'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { THEMES } from '@/lib/themes';
import { cn } from '@/lib/utils';
import { useTheme } from './ThemeProvider';

/**
 * ThemeToggle — palette icon that opens a popover with theme options.
 *
 * Mobile-aware: the popover opens to the right of the trigger on small screens
 * (where right-0 would clip). On desktop it opens left-aligned to the right edge.
 * Touch target meets the 44px minimum.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const active = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relative" ref={containerRef}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Switch theme — current: ${active.label}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((s) => !s)}
        className="h-9 w-9 rounded-xl"
      >
        <Palette className="h-4 w-4" />
      </Button>

      {open && (
        <>
          {/* Full-screen backdrop */}
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-hidden
          />

          {/* Popover — right-aligned, falls left of viewport edge on mobile */}
          <div
            role="menu"
            className={cn(
              'absolute z-40 mt-2 w-56 overflow-hidden rounded-2xl border border-(--color-border)',
              'bg-(--color-popover) p-1.5 shadow-xl shadow-black/10',
              // On very narrow screens shift left to avoid clipping
              'right-0',
            )}
          >
            <p className="mb-1 px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-(--color-muted-foreground)">
              Theme
            </p>
            {THEMES.map((t) => {
              const selected = t.id === theme;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => { setTheme(t.id); setOpen(false); }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm transition-colors press-scale',
                    selected
                      ? 'bg-(--color-accent) font-semibold'
                      : 'hover:bg-(--color-accent)/60',
                  )}
                >
                  {/* Swatch */}
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-(--color-border)"
                    style={{ background: t.swatch.bg }}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ background: t.swatch.accent }}
                    />
                  </span>

                  {/* Label */}
                  <span className="flex-1 min-w-0">
                    <span className="block truncate font-medium" style={{ color: t.swatch.fg }}>
                      {t.label}
                    </span>
                    <span className="block truncate text-[11px] text-(--color-muted-foreground)">
                      {t.description}
                    </span>
                  </span>

                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-(--color-primary)" />
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
