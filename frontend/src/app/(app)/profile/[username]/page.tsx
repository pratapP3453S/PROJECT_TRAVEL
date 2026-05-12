'use client';

import { useParams } from 'next/navigation';
import { MapPin, UserCheck, UserPlus } from 'lucide-react';
import { Container } from '@/components/layout/Container';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ProfileSkeleton, FeedSkeleton } from '@/components/ui/skeleton';
import { initials } from '@/lib/utils';
import { useMeQuery } from '@/features/auth/auth.api';
import { useAppSelector } from '@/store/hooks';
import { usePostsByAuthorQuery } from '@/features/posts/posts.api';
import {
  useFollowMutation,
  useFollowingQuery,
  useUnfollowMutation,
} from '@/features/follows/follows.api';
import { PostCard } from '@/features/posts/components/PostCard';

export default function ProfilePage() {
  const username = (useParams<{ username: string }>()?.username ?? '') as string;
  const me = useAppSelector((s) => s.auth.user);
  const isOwn = !!(me && (me.username === username || me.id === username));

  const meQuery = useMeQuery(undefined, { skip: !isOwn });
  const profile = isOwn ? meQuery.data : null;
  const userId = profile?.id ?? username;

  const postsQuery = usePostsByAuthorQuery({ userId, page: 1, limit: 10 });
  const followingQuery = useFollowingQuery(
    { userId: me?.id ?? '' },
    { skip: !me || isOwn },
  );
  const isFollowing = followingQuery.data?.items.some((e) => e.following?.id === userId);
  const [follow, { isLoading: f1 }] = useFollowMutation();
  const [unfollow, { isLoading: f2 }] = useUnfollowMutation();

  if (isOwn && meQuery.isLoading) {
    return (
      <Container className="max-w-3xl">
        <ProfileSkeleton />
      </Container>
    );
  }

  const displayName = profile
    ? `${profile.firstName} ${profile.lastName}`
    : `@${username}`;

  return (
    <Container className="max-w-3xl">
      {/* Profile card */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card)">
        {/* Cover strip */}
        <div className="h-24 bg-gradient-to-br from-(--color-primary)/20 via-(--color-primary)/10 to-transparent sm:h-32" />

        <div className="relative px-5 pb-5">
          {/* Avatar — overlaps the cover */}
          <div className="-mt-10 mb-3 sm:-mt-12">
            <Avatar className="h-20 w-20 ring-4 ring-(--color-card) sm:h-24 sm:w-24">
              {profile?.avatar && <AvatarImage src={profile.avatar} alt="" />}
              <AvatarFallback className="text-2xl font-bold">
                {initials(profile?.firstName, profile?.lastName)}
              </AvatarFallback>
            </Avatar>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold sm:text-2xl">{displayName}</h1>
              {profile?.username && (
                <p className="text-sm text-(--color-muted-foreground)">@{profile.username}</p>
              )}
              {profile?.bio && (
                <p className="text-sm leading-relaxed text-(--color-foreground)">{profile.bio}</p>
              )}
              {profile?.location && (
                <p className="inline-flex items-center gap-1 text-xs text-(--color-muted-foreground)">
                  <MapPin className="h-3 w-3" />
                  {profile.location}
                </p>
              )}
            </div>

            {!isOwn && me && (
              <Button
                onClick={() => (isFollowing ? unfollow(userId) : follow(userId))}
                disabled={f1 || f2}
                variant={isFollowing ? 'outline' : 'default'}
                className="gap-2 self-start rounded-xl sm:shrink-0"
              >
                {isFollowing ? (
                  <><UserCheck className="h-4 w-4" /> Following</>
                ) : (
                  <><UserPlus className="h-4 w-4" /> Follow</>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Posts section */}
      <div>
        <h2 className="mb-4 text-base font-semibold">Posts</h2>
        {postsQuery.isLoading ? (
          <FeedSkeleton />
        ) : postsQuery.data && postsQuery.data.items.length > 0 ? (
          <div className="space-y-4">
            {postsQuery.data.items.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-(--color-border) p-10 text-center">
            <p className="text-sm text-(--color-muted-foreground)">
              {isOwn ? "You haven't posted anything yet." : 'No posts yet.'}
            </p>
          </div>
        )}
      </div>
    </Container>
  );
}
