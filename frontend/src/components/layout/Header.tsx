'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bookmark,
  Compass,
  Home,
  LogOut,
  MailWarning,
  Menu,
  Package,
  Plus,
  Settings,
  Shield,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useLogoutMutation } from '@/features/auth/auth.api';
import { toast } from '@/lib/toast';
import { initials } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface NavLink {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: string[];
  authOnly?: boolean;
}

const MAIN_NAV: NavLink[] = [
  { href: '/feed',     label: 'Home',     icon: Home },
  { href: '/packages', label: 'Explore',  icon: Package },
  { href: '/bookings', label: 'Trips',    icon: Bookmark, authOnly: true },
  { href: '/wallet',   label: 'Wallet',   icon: Wallet,   authOnly: true },
];

const ROLE_NAV: NavLink[] = [
  { href: '/agency',   label: 'Agency',   icon: BarChart3,  roles: ['AGENCY'] },
  { href: '/admin',    label: 'Admin',    icon: Shield,     roles: ['ADMIN', 'SUPER_ADMIN'] },
];

const USER_NAV: NavLink[] = [
  { href: '/settings/security', label: 'Security', icon: Settings },
];

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: React.ElementType; active?: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        active
          ? 'bg-(--color-primary)/10 text-(--color-primary)'
          : 'text-(--color-muted-foreground) hover:bg-(--color-accent) hover:text-(--color-foreground)',
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </Link>
  );
}

export function Header() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const user = useAppSelector((s) => s.auth.user);
  const [logout] = useLogoutMutation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const pathname = usePathname();

  const onLogout = async () => {
    setDrawerOpen(false);
    await logout();
    toast(dispatch, { title: 'Signed out.' });
    router.push('/login');
  };

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
  const isAgency = user?.role === 'AGENCY';

  const filteredMain = MAIN_NAV.filter((n) => !n.authOnly || !!user);
  const filteredRole = ROLE_NAV.filter((n) =>
    !n.roles || n.roles.some((r) => user?.role === r),
  );

  return (
    <>
      {/* Email verification banner */}
      {user && !user.emailVerified && (
        <div className="bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 dark:bg-amber-900/30 dark:text-amber-100">
          <MailWarning className="mr-1 inline h-3 w-3" /> Email not verified.{' '}
          <Link
            href={`/verify-email?email=${encodeURIComponent(user.email)}`}
            className="font-semibold underline underline-offset-2"
          >
            Verify now →
          </Link>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-(--color-border) bg-(--color-background)/90 backdrop-blur-md supports-[backdrop-filter]:bg-(--color-background)/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:h-16">
          {/* Logo */}
          <Link
            href={user ? '/feed' : '/'}
            className="flex items-center gap-2 font-bold tracking-tight"
            aria-label="TripKar home"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-(--color-primary) text-(--color-primary-foreground)">
              <Compass className="h-4.5 w-4.5" strokeWidth={2.5} />
            </div>
            <span className="hidden text-lg sm:inline">TripKar</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden flex-1 items-center gap-1 pl-4 md:flex">
            {filteredMain.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                  pathname.startsWith(n.href)
                    ? 'bg-(--color-primary)/10 text-(--color-primary)'
                    : 'text-(--color-muted-foreground) hover:text-(--color-foreground)',
                )}
              >
                {n.label}
              </Link>
            ))}
            {filteredRole.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                  pathname.startsWith(n.href)
                    ? 'bg-(--color-primary)/10 text-(--color-primary)'
                    : 'text-(--color-muted-foreground) hover:text-(--color-foreground)',
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          {/* Spacer on mobile */}
          <div className="flex-1 md:hidden" />

          {/* Right actions */}
          <div className="flex items-center gap-1.5">
            <ThemeToggle />

            {user ? (
              <>
                {/* Post button — desktop only */}
                <Button asChild size="sm" variant="ghost" className="hidden sm:flex">
                  <Link href="/feed?compose=1">
                    <Plus className="h-4 w-4" />
                    <span className="hidden lg:inline">Post</span>
                  </Link>
                </Button>

                {/* Avatar — desktop only */}
                <Link
                  href={`/profile/${user.username ?? user.id}`}
                  className="hidden md:block"
                >
                  <Avatar className="h-8 w-8 ring-2 ring-transparent transition-all hover:ring-(--color-primary)/40">
                    {user.avatar && <AvatarFallback className="text-xs">{initials(user.firstName, user.lastName)}</AvatarFallback>}
                    <AvatarFallback className="text-xs">{initials(user.firstName, user.lastName)}</AvatarFallback>
                  </Avatar>
                </Link>

                {/* Sign-out — desktop only */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onLogout}
                  aria-label="Sign out"
                  className="hidden md:flex h-8 w-8"
                >
                  <LogOut className="h-4 w-4" />
                </Button>

                {/* Hamburger — mobile only */}
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden h-9 w-9"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open menu"
                  aria-expanded={drawerOpen}
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:flex">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">Join</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Mobile drawer ──────────────────────────────────────────────────── */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />

            {/* Drawer panel */}
            <motion.aside
              key="drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed inset-y-0 right-0 z-50 flex w-[min(320px,90vw)] flex-col bg-(--color-background) shadow-2xl md:hidden"
              style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
              aria-label="Navigation drawer"
            >
              {/* Drawer header */}
              <div className="flex items-center justify-between border-b border-(--color-border) px-4 py-4">
                {user && (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      {user.avatar && <AvatarFallback className="text-sm">{initials(user.firstName, user.lastName)}</AvatarFallback>}
                      <AvatarFallback className="text-sm">{initials(user.firstName, user.lastName)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-semibold">{user.firstName} {user.lastName}</p>
                      <p className="text-xs text-(--color-muted-foreground)">{user.email}</p>
                    </div>
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="ml-auto h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Nav links */}
              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {filteredMain.map((n) => (
                  <div key={n.href} onClick={() => setDrawerOpen(false)}>
                    <NavItem
                      href={n.href}
                      label={n.label}
                      icon={n.icon}
                      active={pathname.startsWith(n.href)}
                    />
                  </div>
                ))}

                {filteredRole.length > 0 && (
                  <>
                    <div className="my-3 border-t border-(--color-border)" />
                    {filteredRole.map((n) => (
                      <div key={n.href} onClick={() => setDrawerOpen(false)}>
                        <NavItem
                          href={n.href}
                          label={n.label}
                          icon={n.icon}
                          active={pathname.startsWith(n.href)}
                        />
                      </div>
                    ))}
                  </>
                )}

                <div className="my-3 border-t border-(--color-border)" />

                {USER_NAV.map((n) => (
                  <div key={n.href} onClick={() => setDrawerOpen(false)}>
                    <NavItem
                      href={n.href}
                      label={n.label}
                      icon={n.icon}
                      active={pathname.startsWith(n.href)}
                    />
                  </div>
                ))}

                {user && (
                  <div onClick={() => setDrawerOpen(false)}>
                    <NavItem
                      href={`/profile/${user.username ?? user.id}`}
                      label="Profile"
                      icon={User}
                      active={pathname.startsWith('/profile')}
                    />
                  </div>
                )}
              </div>

              {/* Drawer footer */}
              <div className="border-t border-(--color-border) px-4 py-4 flex items-center justify-between">
                <ThemeToggle />
                <Button variant="ghost" size="sm" onClick={onLogout} className="gap-2 text-(--color-muted-foreground)">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
