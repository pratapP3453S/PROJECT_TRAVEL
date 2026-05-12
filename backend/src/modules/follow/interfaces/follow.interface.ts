/**
 * follow.interface — wire shapes returned by FollowController.
 *
 * The Prisma `Follow` row carries internal fields (createdAt, ids only) that
 * are not directly useful to clients. The shapes below colocate the related
 * user mini-profile so the frontend renders avatars/names without a second
 * round-trip.
 */
export interface FollowEdgeUser {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  avatar: string | null;
}

export interface FollowerEdge {
  id: string;
  follower: FollowEdgeUser;
  createdAt: Date;
}

export interface FollowingEdge {
  id: string;
  following: FollowEdgeUser;
  createdAt: Date;
}

export interface FollowCounts {
  followers: number;
  following: number;
}
