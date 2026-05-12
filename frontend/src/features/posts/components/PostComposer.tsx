'use client';

import { useRef, useState } from 'react';
import { Image, MapPin, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAppSelector } from '@/store/hooks';
import { useCreatePostMutation } from '@/features/posts/posts.api';
import { initials } from '@/lib/utils';

export function PostComposer() {
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [showLocation, setShowLocation] = useState(false);
  const [focused, setFocused] = useState(false);
  const me = useAppSelector((s) => s.auth.user);
  const [createPost, { isLoading, error }] = useCreatePostMutation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    try {
      await createPost({ content, location: location || undefined }).unwrap();
      setContent('');
      setLocation('');
      setShowLocation(false);
      setFocused(false);
    } catch {
      // surfaced via error
    }
  };

  const autoResize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  };

  const canPost = content.trim().length > 0 && !isLoading;
  const charCount = content.length;
  const charMax = 5000;
  const charPct = (charCount / charMax) * 100;

  return (
    <div className="overflow-hidden rounded-2xl border border-(--color-border) bg-(--color-card) shadow-sm transition-shadow focus-within:shadow-md">
      <form onSubmit={onSubmit}>
        {/* Composer body */}
        <div className="flex gap-3 p-4">
          {/* Avatar */}
          {me && (
            <Avatar className="h-9 w-9 shrink-0 mt-0.5">
              <AvatarFallback className="text-xs font-semibold">
                {initials(me.firstName, me.lastName)}
              </AvatarFallback>
            </Avatar>
          )}

          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              placeholder="Share your travel story… use #tags"
              value={content}
              onChange={(e) => { setContent(e.target.value); autoResize(); }}
              onFocus={() => setFocused(true)}
              maxLength={charMax}
              rows={focused ? 3 : 2}
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-(--color-foreground) placeholder:text-(--color-muted-foreground) focus:outline-none"
              style={{ minHeight: focused ? '72px' : '44px', transition: 'min-height 0.2s ease' }}
            />
          </div>
        </div>

        {/* Location input */}
        <AnimatePresence>
          {showLocation && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 border-t border-(--color-border) px-4 py-2">
                <MapPin className="h-4 w-4 shrink-0 text-(--color-primary)" />
                <input
                  type="text"
                  placeholder="Add location (e.g. Ladakh, J&K)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="flex-1 bg-transparent text-sm text-(--color-foreground) placeholder:text-(--color-muted-foreground) focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => { setShowLocation(false); setLocation(''); }}
                  className="text-(--color-muted-foreground) hover:text-(--color-foreground) transition-colors"
                  aria-label="Remove location"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toolbar */}
        <AnimatePresence>
          {focused && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="flex items-center justify-between border-t border-(--color-border) px-3 py-2"
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowLocation((v) => !v)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    showLocation
                      ? 'bg-(--color-primary)/10 text-(--color-primary)'
                      : 'text-(--color-muted-foreground) hover:bg-(--color-accent) hover:text-(--color-foreground)'
                  }`}
                  aria-label="Toggle location"
                  aria-pressed={showLocation}
                >
                  <MapPin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-(--color-muted-foreground) hover:bg-(--color-accent) hover:text-(--color-foreground) transition-colors"
                  aria-label="Attach image (coming soon)"
                  disabled
                >
                  <Image className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                {/* Character ring */}
                {charCount > 0 && (
                  <div className="relative h-6 w-6" aria-label={`${charMax - charCount} characters remaining`}>
                    <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
                      <circle
                        cx="12" cy="12" r="9"
                        fill="none"
                        strokeWidth="2.5"
                        className="stroke-(--color-border)"
                      />
                      <circle
                        cx="12" cy="12" r="9"
                        fill="none"
                        strokeWidth="2.5"
                        strokeDasharray={`${2 * Math.PI * 9}`}
                        strokeDashoffset={`${2 * Math.PI * 9 * (1 - charPct / 100)}`}
                        className={charPct > 90 ? 'stroke-rose-500' : 'stroke-(--color-primary)'}
                        strokeLinecap="round"
                      />
                    </svg>
                    {charPct > 80 && (
                      <span className="absolute inset-0 flex items-center justify-center text-[8px] font-bold">
                        {charMax - charCount}
                      </span>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  size="sm"
                  disabled={!canPost}
                  className="gap-1.5 rounded-xl px-4"
                >
                  {isLoading ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Post
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p className="px-4 pb-3 text-xs text-(--color-destructive)">
            {(error as { message?: string }).message ?? 'Could not post. Try again.'}
          </p>
        )}
      </form>
    </div>
  );
}
