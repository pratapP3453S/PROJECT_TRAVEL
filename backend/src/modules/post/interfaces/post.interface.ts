import { Comment, Post, PostVisibility } from '@prisma/client';

/**
 * post.interface — wire shapes returned by the Post module.
 *
 * Prisma's generated `Post` and `Comment` types include relation arrays only
 * when explicitly `include`d. The shapes below describe what the controller
 * actually serialises, including the embedded author mini-profile that every
 * read endpoint joins in.
 */
export interface AuthorMini {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  avatar: string | null;
}

export interface HashtagMini {
  id: string;
  tag: string;
}

export interface PublicPost {
  id: string;
  authorId: string;
  content: string;
  images: string[];
  location: string | null;
  visibility: PostVisibility;
  likeCount: number;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
  author?: AuthorMini;
  hashtags?: { hashtag: HashtagMini }[];
}

export interface PublicComment {
  id: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  content: string;
  createdAt: Date;
  author?: AuthorMini;
  replies?: PublicComment[];
}

/** Internal type alias — what the repository returns from feed-style reads. */
export type PostWithRelations = Post & {
  author?: AuthorMini;
  hashtags?: { hashtag: HashtagMini }[];
};

export type CommentWithRelations = Comment & {
  author?: AuthorMini;
  replies?: CommentWithRelations[];
};
