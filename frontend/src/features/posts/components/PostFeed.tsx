'use client';

import { useFeedQuery, useTimelineQuery } from '@/features/posts/posts.api';
import { FeedSkeleton } from '@/components/ui/skeleton';
import { PostCard } from './PostCard';

interface Props {
  variant?: 'public' | 'timeline';
  hashtag?: string;
}

export function PostFeed({ variant = 'public', hashtag }: Props) {
  const publicQuery = useFeedQuery({ hashtag, page: 1, limit: 10 }, { skip: variant !== 'public' });
  const timelineQuery = useTimelineQuery(
    { page: 1, limit: 10 },
    { skip: variant !== 'timeline' },
  );
  const query = variant === 'timeline' ? timelineQuery : publicQuery;

  if (query.isLoading) return <FeedSkeleton />;

  if (query.isError || !query.data) {
    return (
      <p className="text-sm text-(--color-destructive)">
        Could not load the feed. Please try again.
      </p>
    );
  }

  if (query.data.items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-(--color-border) p-10 text-center text-sm text-(--color-muted-foreground)">
        {variant === 'timeline'
          ? 'Follow some travelers to populate your timeline.'
          : 'No posts yet. Be the first to share!'}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {query.data.items.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
}
