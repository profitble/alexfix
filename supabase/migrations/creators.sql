-- Create creators table
CREATE TABLE IF NOT EXISTS creators (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'inactive' CHECK (status IN ('active', 'trial', 'attention', 'inactive')),
  post_activity INTEGER DEFAULT 0,
  post_activity_days BOOLEAN[] DEFAULT ARRAY[false, false, false, false, false, false, false],
  total_views INTEGER DEFAULT 0,
  peak_views INTEGER DEFAULT 0,
  instagram_url TEXT NOT NULL,
  tiktok_url TEXT NOT NULL,
  payout NUMERIC(10, 2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  profile_picture_url TEXT,
  start_date TEXT CHECK (start_date ~ '^\d{2}/\d{2}$' OR start_date IS NULL),
  videos JSONB DEFAULT '[]'::jsonb
);

-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_creators_status ON creators(status);
CREATE INDEX IF NOT EXISTS idx_creators_created_at ON creators(created_at DESC);

-- Enable Row Level Security
ALTER TABLE creators ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (adjust based on your auth requirements)
-- For production, you'll want to restrict this based on authenticated users
CREATE POLICY "Allow all operations on creators" ON creators
  FOR ALL
  USING (true)
  WITH CHECK (true);

