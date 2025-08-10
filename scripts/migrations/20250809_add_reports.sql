-- Reports entity and server-side dedup helpers

-- Create reports table
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  period_window TEXT NOT NULL, -- e.g., ISO week like 2025-W32
  preferences_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ready','in_progress','failed')),
  version_id TEXT NOT NULL, -- semantic version of report content/template
  content_html TEXT, -- rendered report content
  summary TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  UNIQUE (user_id, period_window, preferences_hash, version_id)
);

CREATE INDEX IF NOT EXISTS idx_reports_user_generated_at ON reports(user_id, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_user_status ON reports(user_id, status);

-- pgcrypto not required if using md5(); keeping line commented for reference
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper: stable unique key for deals
-- Uses normalized composite signature across name, merchant, price, and week bucket
CREATE OR REPLACE FUNCTION deal_unique_key(
  name TEXT,
  merchant TEXT,
  current_price NUMERIC,
  valid_from TIMESTAMPTZ
) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT md5(
    lower(coalesce(trim(name), '')) || '|' || 
    lower(coalesce(trim(merchant), '')) || '|' ||
    coalesce(to_char(current_price, 'FM9999999990D00'), '0.00') || '|' ||
    to_char(date_trunc('week', coalesce(valid_from, now())), 'IYYY-"W"IW')
  );
$$;

-- Materialized view for deduped deals with zip code for area filtering
CREATE MATERIALIZED VIEW IF NOT EXISTS deduped_deals AS
WITH u_item AS (
  SELECT 
    i.id AS source_id,
    'item'::text AS source,
    i.name,
    i.merchant,
    i.current_price,
    i.original_price,
    i.valid_from,
    i.valid_to,
    ar.zip_code,
    deal_unique_key(i.name, i.merchant, i.current_price, i.valid_from) AS unique_key,
    (i.original_price - i.current_price) AS absolute_savings
  FROM item i
  JOIN api_results ar ON ar.id = i.api_results_id
  WHERE i.current_price IS NOT NULL
), u_ecom AS (
  SELECT 
    e.id AS source_id,
    'ecom_item'::text AS source,
    e.name,
    e.merchant,
    e.current_price,
    e.original_price,
    e.valid_from,
    e.valid_to,
    ar.zip_code,
    deal_unique_key(e.name, e.merchant, e.current_price, e.valid_from) AS unique_key,
    (e.original_price - e.current_price) AS absolute_savings
  FROM ecom_item e
  JOIN api_results ar ON ar.id = e.api_results_id
  WHERE e.current_price IS NOT NULL
), unioned AS (
  SELECT * FROM u_item
  UNION ALL
  SELECT * FROM u_ecom
), ranked AS (
  SELECT
    *,
    ROW_NUMBER() OVER (
      PARTITION BY unique_key
      ORDER BY
        COALESCE(absolute_savings, 0) DESC,
        COALESCE(valid_to, now()) DESC
    ) AS rn
  FROM unioned
)
SELECT 
  unique_key,
  source,
  source_id,
  name,
  merchant,
  current_price,
  original_price,
  zip_code,
  valid_from,
  valid_to,
  absolute_savings
FROM ranked
WHERE rn = 1;

CREATE INDEX IF NOT EXISTS idx_deduped_deals_zip ON deduped_deals(zip_code);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant ON deduped_deals(merchant);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_unique_key ON deduped_deals(unique_key);

-- RPC: get deduped deals by zip with pagination
CREATE OR REPLACE FUNCTION get_deduped_deals_by_zip(
  p_zip TEXT,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
) RETURNS TABLE (
  unique_key TEXT,
  source TEXT,
  source_id INTEGER,
  name TEXT,
  merchant TEXT,
  current_price NUMERIC,
  original_price NUMERIC,
  zip_code TEXT,
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  absolute_savings NUMERIC
) LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT *
  FROM deduped_deals
  WHERE zip_code = p_zip
  ORDER BY COALESCE(absolute_savings, 0) DESC, COALESCE(valid_to, now()) DESC
  LIMIT LEAST(p_limit, 200)
  OFFSET GREATEST(p_offset, 0);
$$;

-- Permissions
REVOKE ALL ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) TO anon, authenticated;


