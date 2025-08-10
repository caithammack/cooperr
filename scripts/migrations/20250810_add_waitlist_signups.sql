-- Waitlist signups table

-- Create table to capture future user interest
CREATE TABLE IF NOT EXISTS waitlist_signups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT,
  email TEXT NOT NULL,
  zip_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB DEFAULT '{}'::jsonb
);

-- Enforce unique emails (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS uq_waitlist_email_lower
  ON waitlist_signups (lower(email));

-- RLS: enabled by default, with permissive insert for unauthenticated users
ALTER TABLE waitlist_signups ENABLE ROW LEVEL SECURITY;

-- Only allow inserts from public/anon and authenticated clients
DROP POLICY IF EXISTS "allow_insert_anyone" ON waitlist_signups;
CREATE POLICY "allow_insert_anyone" ON waitlist_signups
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- No SELECT/UPDATE/DELETE policies defined, so reads and mutations are blocked for anon/authenticated.
-- Service role bypasses RLS and can manage data for administration.


