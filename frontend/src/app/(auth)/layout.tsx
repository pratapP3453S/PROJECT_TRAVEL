import Link from 'next/link';
import { Compass } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

/**
 * AuthLayout — full-screen centered layout for sign-in / sign-up flows.
 * On mobile it fills the whole screen (native app feel).
 * On desktop it centers content with a decorative side panel.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex min-h-screen flex-col bg-(--color-background)"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold"
          aria-label="TripKar home"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-(--color-primary)">
            <Compass className="h-4.5 w-4.5 text-(--color-primary-foreground)" strokeWidth={2.5} />
          </div>
          <span className="text-lg">TripKar</span>
        </Link>
        <ThemeToggle />
      </header>

      {/* Main — vertically centered, horizontally padded */}
      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-[400px]">
          {children}
        </div>
      </main>

      {/* Footer hint */}
      <footer className="shrink-0 py-4 text-center text-xs text-(--color-muted-foreground)">
        By continuing you agree to our Terms &amp; Privacy Policy.
      </footer>
    </div>
  );
}
