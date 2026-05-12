export type ReviewTarget = 'PACKAGE' | 'AGENCY';

export interface Review {
  id: string;
  authorId: string;
  targetType: ReviewTarget;
  targetId: string;
  rating: number;
  title: string | null;
  content: string;
  createdAt: string;
  author?: {
    id: string;
    firstName: string;
    lastName: string;
    username: string | null;
    avatar: string | null;
  };
}

export interface CreateReviewBody {
  targetType: ReviewTarget;
  targetId: string;
  rating: number;
  title?: string;
  content: string;
}
