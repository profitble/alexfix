export interface Creator {
  id: string;
  name: string;
  status: "active" | "trial" | "attention"; // Status is computed dynamically from videos
  postActivity: number;
  postActivityDays?: boolean[]; // Last 7 days flags
  totalViews: number;
  peakViews: number;
  viewsTrendData: { value: number }[];
  instagramUrl: string;
  tiktokUrl: string;
  payout: number;
  createdAt: string;
  profilePictureUrl?: string;
  videos?: Array<{ views: number; likes?: number; comments?: number; shares?: number; createTime?: number; timestamp?: number; videoId?: string; shortcode?: string; thumbnailUrl?: string; caption?: string }>; // All videos since onboarding
  startDate?: string; // MM/DD format
}

export type DateRange = 'this-week' | 'last-week';

export interface CreatorFormData {
  name: string;
  instagramUrl: string;
  tiktokUrl: string;
  trial: 'yes' | 'no';
}

export interface CommentAssignment {
  id: string;
  creatorId: string;
  videoId?: string;
  videoUrl: string;
  platform: 'tiktok' | 'instagram';
  fakeAccountUsername: string;
  status: 'pending' | 'assigned' | 'commented' | 'verified' | 'likes_botted';
  assignedAt: string;
  commentedAt?: string;
  commentText?: string;
  commentId?: string;
  likesOrderId?: string;
  createdAt: string;
}

