import { Post, PostVisibility } from '@prisma/client';

/**
 * PostViewerContext — minimum information needed to evaluate visibility.
 *
 * `viewerId` is `null` for unauthenticated callers.
 * `isFollowing` is `null` when not loaded — implementations that need it must
 * load it themselves; this avoids forcing every caller to look up the follow
 * edge for posts whose visibility is `PUBLIC`.
 */
export interface PostViewerContext {
  viewerId: string | null;
  /** Pre-resolved follower flag, if the caller already knows it. */
  isFollowing?: boolean | null;
}

/**
 * IPostVisibilityPolicy — decides whether a single Post may be returned to a
 * given viewer.
 *
 * Why a strategy?
 *  Visibility rules vary by product mode:
 *   • Standard               — PUBLIC for all, FOLLOWERS for follows + owner,
 *                              PRIVATE for owner only.
 *   • Strict (closed beta)   — PUBLIC also requires sign-in.
 *   • Geo-restricted (future)— honour origin-country deny-lists.
 *
 *  Surfacing this through a strategy lets PostService and PostRepository stay
 *  agnostic — they ask the policy and apply the answer.
 */
export interface IPostVisibilityPolicy {
  /**
   * Synchronous fast-path used when assembling a single-post response.
   * Returns true ⇔ the post may be shown to the viewer.
   *
   * Implementations MUST NOT touch the DB; if more context is needed beyond
   * `PostViewerContext`, the caller is responsible for loading it (e.g. via
   * FollowService) before invoking the policy.
   */
  canView(post: Post, viewer: PostViewerContext): boolean;

  /**
   * Returns the set of Prisma `visibility` values the policy permits a list
   * query to surface for the given viewer. Used by repository feed queries
   * to push the filter down to SQL instead of materialising and discarding.
   */
  allowedVisibilitiesForList(viewer: PostViewerContext): PostVisibility[];
}
