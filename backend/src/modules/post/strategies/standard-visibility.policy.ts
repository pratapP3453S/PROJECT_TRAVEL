import { Injectable } from '@nestjs/common';
import { Post, PostVisibility } from '@prisma/client';
import {
  IPostVisibilityPolicy,
  PostViewerContext,
} from '../interfaces/post-visibility-policy.interface';

/**
 * StandardVisibilityPolicy — default IPostVisibilityPolicy.
 *
 * Rules:
 *   • PUBLIC      → visible to everyone, anonymous included
 *   • FOLLOWERS   → owner + viewers with `isFollowing === true`
 *   • PRIVATE     → owner only
 *
 * Soft-deleted posts (`deletedAt != null`) are filtered upstream by the
 * repository — this policy assumes its input is already a "live" row.
 *
 * `allowedVisibilitiesForList` projects the rules into the SQL push-down used
 * by paginated reads:
 *   • anon viewer            → [PUBLIC]
 *   • signed-in viewer       → [PUBLIC, FOLLOWERS] (owner-private fall-through
 *                              is left to the per-row check on detail reads;
 *                              including PRIVATE in a feed query would surface
 *                              other users' private posts).
 */
@Injectable()
export class StandardVisibilityPolicy implements IPostVisibilityPolicy {
  canView(post: Post, viewer: PostViewerContext): boolean {
    if (post.visibility === PostVisibility.PUBLIC) return true;
    if (!viewer.viewerId) return false;
    if (post.authorId === viewer.viewerId) return true;
    if (post.visibility === PostVisibility.FOLLOWERS) return viewer.isFollowing === true;
    return false; // PRIVATE
  }

  allowedVisibilitiesForList(viewer: PostViewerContext): PostVisibility[] {
    if (!viewer.viewerId) return [PostVisibility.PUBLIC];
    return [PostVisibility.PUBLIC, PostVisibility.FOLLOWERS];
  }
}
