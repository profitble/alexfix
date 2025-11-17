-- Create comment_assignments table
CREATE TABLE IF NOT EXISTS comment_assignments (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  video_id TEXT,
  video_url TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('tiktok', 'instagram')),
  fake_account_username TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'assigned', 'commented', 'verified', 'likes_botted')),
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  commented_at TIMESTAMP WITH TIME ZONE,
  comment_text TEXT,
  comment_id TEXT,
  likes_order_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_comment_assignments_creator_id ON comment_assignments(creator_id);
CREATE INDEX IF NOT EXISTS idx_comment_assignments_video_id ON comment_assignments(video_id);
CREATE INDEX IF NOT EXISTS idx_comment_assignments_fake_account_username ON comment_assignments(fake_account_username);
CREATE INDEX IF NOT EXISTS idx_comment_assignments_status ON comment_assignments(status);
CREATE INDEX IF NOT EXISTS idx_comment_assignments_platform ON comment_assignments(platform);
CREATE INDEX IF NOT EXISTS idx_comment_assignments_created_at ON comment_assignments(created_at DESC);

-- Enable Row Level Security
ALTER TABLE comment_assignments ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations
CREATE POLICY "Allow all operations on comment_assignments" ON comment_assignments
  FOR ALL
  USING (true)
  WITH CHECK (true);

