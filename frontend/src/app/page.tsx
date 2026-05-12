import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  Compass,
  MapPin,
  Package,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/ui/button';

// ── Static feature cards ────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: Users,
    title: 'Travel social feed',
    body: 'Post real stories and photos. Follow travelers whose taste you trust.',
    color: 'text-violet-500',
    bg: 'bg-violet-500/10',
  },
  {
    icon: Package,
    title: 'Curated packages',
    body: 'Verified agencies publish customizable trips across every Indian destination.',
    color: 'text-sky-500',
    bg: 'bg-sky-500/10',
  },
  {
    icon: Sparkles,
    title: 'Fully customizable',
    body: 'Hotel tier, opt-outs, add-ons — your trip built exactly how you want it.',
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
  },
  {
    icon: BarChart3,
    title: 'Agency dashboard',
    body: 'Agencies get analytics, wallet payouts, subscription plans and export tools.',
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
  },
] as const;

const STATS = [
  { value: '500+', label: 'Packages listed' },
  { value: '120+', label: 'Verified agencies' },
  { value: '10 k+', label: 'Travelers' },
  { value: '4.8★', label: 'Avg rating' },
] as const;

const DESTINATIONS = [
  { name: 'Ladakh', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80' },
  { name: 'Goa', img: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=400&q=80' },
  { name: 'Kerala', img: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?w=400&q=80' },
  { name: 'Rajasthan', img: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=400&q=80' },
  { name: 'Himachal', img: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=400&q=80' },
  { name: 'Uttarakhand', img: 'https://images.unsplash.com/photo-1571401835393-8c5f35328320?w=400&q=80' },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-(--color-background)">
      <Header />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        {/* Gradient blobs */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 left-1/2 h-[600px] w-[800px] -translate-x-1/2 rounded-full bg-(--color-primary)/8 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute right-0 top-20 h-72 w-72 rounded-full bg-violet-500/6 blur-3xl"
        />

        <Container className="relative py-14 sm:py-20 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-(--color-border) bg-(--color-background) px-4 py-1.5 text-xs font-medium shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-(--color-primary)" />
              India's travel-first social network
            </div>

            {/* Headline */}
            <h1 className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Share the trip.{' '}
              <span className="relative inline-block text-(--color-primary)">
                Plan the next one.
              </span>{' '}
              Together.
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-pretty text-base text-(--color-muted-foreground) sm:text-lg">
              TripKar connects real travelers, verified agencies, and customizable packages in one
              place — post stories, discover trips, book on your terms.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button asChild size="lg" className="w-full rounded-xl sm:w-auto">
                <Link href="/register">
                  Start for free <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full rounded-xl sm:w-auto">
                <Link href="/packages">
                  <MapPin className="h-4 w-4" /> Browse packages
                </Link>
              </Button>
            </div>

            {/* Social proof */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-6">
              {STATS.map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-2xl font-bold text-(--color-foreground)">{s.value}</p>
                  <p className="text-xs text-(--color-muted-foreground)">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* ── Destination strips ────────────────────────────────────────────── */}
      <section className="overflow-hidden py-2">
        <div className="flex gap-3 overflow-x-auto px-4 pb-4 scrollbar-hidden scroll-snap-x sm:justify-center">
          {DESTINATIONS.map((d) => (
            <Link
              key={d.name}
              href={`/packages?destination=${encodeURIComponent(d.name)}`}
              className="group relative shrink-0 scroll-snap-align-start overflow-hidden rounded-2xl press-scale"
              style={{ width: 'min(180px, 42vw)', height: 'min(220px, 52vw)' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={d.img}
                alt={d.name}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <span className="absolute bottom-3 left-0 right-0 text-center text-sm font-bold text-white drop-shadow">
                {d.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Feature grid ─────────────────────────────────────────────────── */}
      <section className="py-16 sm:py-20">
        <Container>
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Everything for the modern traveler
            </h2>
            <p className="mt-3 text-(--color-muted-foreground)">
              One platform — travel stories, packages, bookings, and agency tools.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, body, color, bg }) => (
              <div
                key={title}
                className="group rounded-2xl border border-(--color-border) bg-(--color-card) p-5 transition-all hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className={`mb-4 inline-flex rounded-xl p-2.5 ${bg}`}>
                  <Icon className={`h-5 w-5 ${color}`} />
                </div>
                <h3 className="mb-1.5 font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-(--color-muted-foreground)">{body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* ── Social proof CTA strip ────────────────────────────────────────── */}
      <section className="border-t border-(--color-border) bg-(--color-muted)/40 py-14">
        <Container className="text-center">
          <div className="mb-4 flex items-center justify-center gap-1">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="h-5 w-5 fill-amber-400 text-amber-400" />
            ))}
          </div>
          <p className="mx-auto max-w-lg text-lg font-semibold">
            "Booked my Spiti Valley trip in under 10 minutes — fully customized, exactly what I
            wanted."
          </p>
          <p className="mt-2 text-sm text-(--color-muted-foreground)">
            — Priya S., solo traveler from Bangalore
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button asChild size="lg" className="w-full rounded-xl sm:w-auto">
              <Link href="/register">
                Join TripKar — it's free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full rounded-xl sm:w-auto">
              <Link href="/feed">
                <Bookmark className="h-4 w-4" /> See the feed
              </Link>
            </Button>
          </div>
        </Container>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <footer className="border-t border-(--color-border) py-8">
        <Container className="py-0">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-2 font-bold">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--color-primary)">
                <Compass className="h-4 w-4 text-(--color-primary-foreground)" strokeWidth={2.5} />
              </div>
              TripKar
            </div>
            <p className="text-center text-xs text-(--color-muted-foreground)">
              © {new Date().getFullYear()} TripKar. Built for Indian travelers.
            </p>
            <div className="flex gap-4 text-sm text-(--color-muted-foreground)">
              <Link href="/feed" className="hover:text-(--color-foreground) transition-colors">Feed</Link>
              <Link href="/packages" className="hover:text-(--color-foreground) transition-colors">Packages</Link>
              <Link href="/register" className="hover:text-(--color-foreground) transition-colors">Sign up</Link>
            </div>
          </div>
        </Container>
      </footer>
    </div>
  );
}
