'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Container } from '@/components/layout/Container';
import { FeedSkeleton } from '@/components/ui/skeleton';
import { useAppSelector } from '@/store/hooks';
import { PostComposer } from '@/features/posts/components/PostComposer';
import { PostFeed } from '@/features/posts/components/PostFeed';

type FeedTab = 'public' | 'timeline';

const TABS: { value: FeedTab; label: string }[] = [
  { value: 'public', label: 'Explore' },
  { value: 'timeline', label: 'Following' },
];

function FeedContent() {
  const sp = useSearchParams();
  const hashtag = sp.get('hashtag') ?? undefined;
  const me = useAppSelector((s) => s.auth.user);
  const [tab, setTab] = useState<FeedTab>('public');

  return (
    <Container className="max-w-2xl">
      {/* Post composer — only when logged in */}
      {me && (
        <div className="mb-5">
          <PostComposer />
        </div>
      )}

      {/* Hashtag filter banner */}
      {hashtag && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-(--color-border) bg-(--color-muted) px-4 py-2.5 text-sm">
          <span className="text-(--color-muted-foreground)">Showing</span>
          <span className="font-semibold text-(--color-primary)">#{hashtag}</span>
        </div>
      )}

      {/* Tab switcher — segmented pill style */}
      {me && !hashtag && (
        <div className="relative mb-5 flex gap-0 rounded-xl border border-(--color-border) bg-(--color-muted) p-1">
          {TABS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className="relative flex-1 rounded-lg py-1.5 text-sm font-medium transition-colors"
              aria-selected={tab === value}
              role="tab"
            >
              {tab === value && (
                <motion.div
                  layoutId="feed-tab-indicator"
                  className="absolute inset-0 rounded-lg bg-(--color-background) shadow-sm"
                  transition={{ type: 'spring', damping: 26, stiffness: 380 }}
                />
              )}
              <span
                className={[
                  'relative z-10 transition-colors',
                  tab === value ? 'text-(--color-foreground) font-semibold' : 'text-(--color-muted-foreground)',
                ].join(' ')}
              >
                {label}
              </span>
            </button>
          ))}
        </div>
      )}

      <PostFeed variant={tab} hashtag={hashtag} />
    </Container>
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={
      <Container className="max-w-2xl">
        <FeedSkeleton />
      </Container>
    }>
      <FeedContent />
    </Suspense>
  );
}
