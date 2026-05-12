'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Heart, MapPin, MessageCircle, MoreHorizontal } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { initials, timeAgo } from '@/lib/utils';
import { useLikePostMutation, useUnlikePostMutation } from '@/features/posts/posts.api';
import { useAppSelector } from '@/store/hooks';
import type { Post } from '@/features/posts/types';

interface Props {
  post: Post;
  initiallyLiked?: boolean;
}

export function PostCard({ post, initiallyLiked = false }: Props) {
  const me = useAppSelector((s) => s.auth.user);
  const [liked, setLiked] = useState(initiallyLiked);
  const [likeCount, setLikeCount] = useState(post.likeCount ?? 0);
  const [like] = useLikePostMutation();
  const [unlike] = useUnlikePostMutation();

  const onToggleLike = async () => {
    if (!me) return;
    // Optimistic update — instant feedback, rollback on error
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((c) => c + (wasLiked ? -1 : 1));
    try {
      if (wasLiked) await unlike(post.id).unwrap();
      else await like(post.id).unwrap();
    } catch {
      setLiked(wasLiked);
      setLikeCount((c) => c + (wasLiked ? 1 : -1));
    }
  };

  const author = post.author;
  const images = post.images ?? [];

  return (
    <article className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card) transition-shadow hover:shadow-md">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4">
        <Link
          href={`/profile/${author?.username ?? author?.id ?? '#'}`}
          className="shrink-0"
          aria-label={`${author?.firstName} ${author?.lastName}'s profile`}
        >
          <Avatar className="h-10 w-10 ring-2 ring-transparent transition-all hover:ring-(--color-primary)/30">
            {author?.avatar && <AvatarImage src={author.avatar} alt="" />}
            <AvatarFallback className="text-sm font-semibold">
              {initials(author?.firstName, author?.lastName)}
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="min-w-0 flex-1">
          <Link
            href={`/profile/${author?.username ?? author?.id ?? '#'}`}
            className="text-sm font-semibold hover:text-(--color-primary) transition-colors"
          >
            {author?.firstName} {author?.lastName}
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-(--color-muted-foreground)">
            <span>{timeAgo(post.createdAt)}</span>
            {post.location && (
              <span className="inline-flex items-center gap-0.5">
                <MapPin className="h-2.5 w-2.5" />
                {post.location}
              </span>
            )}
          </div>
        </div>

        <button
          className="flex h-8 w-8 items-center justify-center rounded-full text-(--color-muted-foreground) hover:bg-(--color-accent) transition-colors"
          aria-label="Post options"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      {/* Body text */}
      {post.content && (
        <p className="line-clamp-3 px-4 pt-3 text-sm leading-relaxed text-(--color-foreground)">
          {post.content}
        </p>
      )}

      {/* Hashtags */}
      {post.hashtags && post.hashtags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-2">
          {post.hashtags.slice(0, 5).map(({ hashtag }) => (
            <Link
              key={hashtag.id}
              href={`/feed?hashtag=${hashtag.tag}`}
              className="rounded-full bg-(--color-primary)/10 px-2.5 py-0.5 text-[11px] font-medium text-(--color-primary) hover:bg-(--color-primary)/20 transition-colors"
            >
              #{hashtag.tag}
            </Link>
          ))}
        </div>
      )}

      {/* Image grid */}
      {images.length > 0 && (
        <div className={`mt-3 ${images.length === 1 ? '' : 'px-0'}`}>
          {images.length === 1 ? (
            // Full-width single image
            <div className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={images[0]}
                alt=""
                className="aspect-[4/3] w-full object-cover"
                loading="lazy"
              />
            </div>
          ) : (
            // Multi-image grid
            <div
              className={`grid gap-0.5 px-4 ${
                images.length === 2 ? 'grid-cols-2' :
                images.length === 3 ? 'grid-cols-3' :
                'grid-cols-2'
              }`}
            >
              {images.slice(0, 4).map((src, idx) => (
                <div
                  key={src}
                  className={`relative overflow-hidden rounded-xl ${
                    images.length === 3 && idx === 0 ? 'col-span-2' : ''
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt=""
                    className="aspect-square w-full object-cover"
                    loading="lazy"
                  />
                  {/* +N overlay for 4th image */}
                  {idx === 3 && images.length > 4 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <span className="text-lg font-bold text-white">+{images.length - 4}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer — actions */}
      <div className="flex items-center gap-0 px-2 pb-2 pt-1">
        {/* Like button with heart animation */}
        <button
          onClick={onToggleLike}
          disabled={!me}
          className="flex min-h-[2.75rem] min-w-[3rem] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-(--color-accent) disabled:pointer-events-none disabled:opacity-50 press-scale"
          aria-label={liked ? 'Unlike post' : 'Like post'}
          aria-pressed={liked}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={liked ? 'liked' : 'unliked'}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <Heart
                className={`h-4.5 w-4.5 transition-colors ${
                  liked ? 'fill-rose-500 text-rose-500' : 'text-(--color-muted-foreground)'
                }`}
              />
            </motion.div>
          </AnimatePresence>
          <span className={`text-xs ${liked ? 'text-rose-500' : 'text-(--color-muted-foreground)'}`}>
            {likeCount}
          </span>
        </button>

        {/* Comment button */}
        <Link
          href={`/posts/${post.id}`}
          className="flex min-h-[2.75rem] min-w-[3rem] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-(--color-muted-foreground) hover:bg-(--color-accent) transition-colors press-scale"
          aria-label="View comments"
        >
          <MessageCircle className="h-4.5 w-4.5" />
          <span className="text-xs">{post.commentCount ?? 0}</span>
        </Link>
      </div>
    </article>
  );
}
