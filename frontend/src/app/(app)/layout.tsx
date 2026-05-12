import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      {/*
       * pb-safe-nav: clears the fixed 64px bottom nav on mobile + safe-area inset.
       * On desktop (md+) the BottomNav is hidden so this padding is effectively 0.
       * min-h: ensures background fills the screen even on short pages.
       */}
      <main className="min-h-[calc(100dvh-3.5rem)] pb-safe-nav md:pb-6">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
