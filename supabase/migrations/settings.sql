-- Create settings table
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  project_name TEXT NOT NULL DEFAULT 'Kalshi UGC',
  profile_picture_url TEXT,
  brand_colors JSONB DEFAULT '{"green": "#28954a", "red": "#ea2258", "blue": "#1754D8"}'::jsonb,
  payout_rate_per_thousand NUMERIC(10, 2) DEFAULT 2,
  user_email TEXT,
  comment_account_usernames JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for common queries
CREATE INDEX IF NOT EXISTS idx_settings_id ON settings(id);

-- Enable Row Level Security
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

-- Create policy to allow all operations (adjust based on your auth requirements)
-- For production, you'll want to restrict this based on authenticated users
CREATE POLICY "Allow all operations on settings" ON settings
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Insert default settings row if it doesn't exist
INSERT INTO settings (id, project_name, brand_colors, payout_rate_per_thousand)
VALUES ('default', 'Kalshi UGC', '{"green": "#28954a", "red": "#ea2258", "blue": "#1754D8"}'::jsonb, 2)
ON CONFLICT (id) DO NOTHING;

