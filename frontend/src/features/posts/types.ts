export type PostVisibility = 'PUBLIC' | 'FOLLOWERS' | 'PRIVATE';

export interface PostAuthor {
  id: string;
  firstName: string;
  lastName: string;
  username: string | null;
  avatar: string | null;
}

export interface Hashtag {
  id: string;
  tag: string;
}

export interface Post {
  id: string;
  authorId: string;
  content: string;
  images: string[];
  location: string | null;
  visibility: PostVisibility;
  likeCount: number;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  author?: PostAuthor;
  hashtags?: { hashtag: Hashtag }[];
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  content: string;
  createdAt: string;
  author?: PostAuthor;
  replies?: Comment[];
}

export interface CreatePostBody {
  content: string;
  images?: string[];
  location?: string;
  visibility?: PostVisibility;
  hashtags?: string[];
}
