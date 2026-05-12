'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Bookmark,
  Compass,
  Home,
  Package,
  User,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  icon: React.ElementType;
  label: string;
  authOnly?: boolean;
  match?: (path: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/feed',
    icon: Home,
    label: 'Home',
    match: (p) => p === '/feed' || p === '/',
  },
  {
    href: '/packages',
    icon: Package,
    label: 'Explore',
    match: (p) => p.startsWith('/packages'),
  },
  {
    href: '/bookings',
    icon: Bookmark,
    label: 'Trips',
    authOnly: true,
    match: (p) => p.startsWith('/bookings'),
  },
  {
    href: '/discover',
    icon: Compass,
    label: 'Discover',
    match: (p) => p.startsWith('/discover') || p.startsWith('/agencies'),
  },
  {
    href: '/profile/me',
    icon: User,
    label: 'You',
    authOnly: true,
    match: (p) => p.startsWith('/profile') || p.startsWith('/settings') || p.startsWith('/wallet'),
  },
];

/**
 * BottomNav — native-app-style tab bar, visible only on mobile (< md).
 * Hidden on desktop (md+) because the Header handles navigation there.
 * Positioned with safe-area-inset-bottom for Capacitor / notch devices.
 */
export function BottomNav() {
  const pathname = usePathname();
  const user = useAppSelector((s) => s.auth.user);

  const visibleItems = NAV_ITEMS.filter((item) => !item.authOnly || !!user);

  // Redirect profile link to actual username
  const resolveHref = (item: NavItem) => {
    if (item.href === '/profile/me' && user) {
      return `/profile/${user.username ?? user.id}`;
    }
    return item.href;
  };

  return (
    <nav
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-(--color-border) bg-(--color-background)/95 backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Mobile navigation"
    >
      <div className="flex h-16 items-stretch">
        {visibleItems.map((item) => {
          const active = item.match ? item.match(pathname) : pathname.startsWith(item.href);
          const href = resolveHref(item);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={href}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors press-scale',
                active
                  ? 'text-(--color-primary)'
                  : 'text-(--color-muted-foreground) hover:text-(--color-foreground)',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <div className="relative">
                <Icon
                  className={cn(
                    'h-5 w-5 transition-all',
                    active ? 'scale-110' : 'scale-100',
                  )}
                  strokeWidth={active ? 2.5 : 1.8}
                />
                {active && (
                  <motion.div
                    layoutId="bottom-nav-indicator"
                    className="absolute -inset-1.5 -z-10 rounded-full bg-(--color-primary)/12"
                    transition={{ type: 'spring', damping: 26, stiffness: 380 }}
                  />
                )}
              </div>
              <span className={cn('transition-opacity', active ? 'opacity-100' : 'opacity-60')}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
