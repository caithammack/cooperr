-- Rebuild deduped_deals to use only item table with aggregated zip_codes and a stable unique key

-- 1) Helper function: stable unique key for deduped items
--    Uses a normalized signature across the GROUP BY columns
CREATE OR REPLACE FUNCTION deduped_item_unique_key(
  p_item_id TEXT,
  p_name TEXT,
  p_merchant_id INTEGER,
  p_current_price NUMERIC,
  p_original_price NUMERIC,
  p_image_url TEXT,
  p_description TEXT,
  p_valid_from TIMESTAMPTZ,
  p_valid_to TIMESTAMPTZ,
  p_cat_one TEXT,
  p_cat_two TEXT
) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT md5(
    coalesce(trim(p_item_id), '') || '|' ||
    lower(coalesce(trim(p_name), '')) || '|' ||
    coalesce(p_merchant_id::text, '') || '|' ||
    coalesce(to_char(p_current_price, 'FM9999999990D00'), '') || '|' ||
    coalesce(to_char(p_original_price, 'FM9999999990D00'), '') || '|' ||
    coalesce(trim(p_image_url), '') || '|' ||
    coalesce(trim(p_description), '') || '|' ||
    coalesce(to_char(p_valid_from, 'YYYY-MM-DD"T"HH24:MI:SS'), '') || '|' ||
    coalesce(to_char(p_valid_to, 'YYYY-MM-DD"T"HH24:MI:SS'), '') || '|' ||
    lower(coalesce(trim(p_cat_one), '')) || '|' ||
    lower(coalesce(trim(p_cat_two), ''))
  );
$$;

-- 2) Drop dependent RPC then drop and recreate materialized view
DROP FUNCTION IF EXISTS get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER);
DROP MATERIALIZED VIEW IF EXISTS deduped_deals;

CREATE MATERIALIZED VIEW deduped_deals AS
SELECT
  -- Unique key across the grouped fields
  deduped_item_unique_key(
    i.item_id,
    i.name,
    i.merchant_id,
    i.current_price,
    i.original_price,
    i.image_url,
    i.description,
    i.valid_from,
    i.valid_to,
    i.cat_one,
    i.cat_two
  ) AS unique_key,

  -- Grouped identifying attributes
  'item'::text AS source,
  i.item_id,
  i.name,
  i.merchant_id,
  i.merchant,
  i.current_price,
  i.original_price,
  (i.original_price - i.current_price) AS absolute_savings,
  i.image_url,
  i.description,
  i.valid_from,
  i.valid_to,
  i.cat_one,
  i.cat_two,

  -- Maintain a representative source row id (useful for debugging/joins)
  MIN(i.id) AS source_id,

  -- Aggregate all zip codes where this item appears
  ARRAY_REMOVE(ARRAY_AGG(DISTINCT i.zip_code::text), NULL) AS zip_codes
FROM item i
WHERE i.current_price IS NOT NULL
GROUP BY
  i.item_id,
  i.name,
  i.merchant_id,
  i.merchant,
  i.current_price,
  i.original_price,
  i.image_url,
  i.description,
  i.valid_from,
  i.valid_to,
  i.cat_one,
  i.cat_two;

-- 3) Indexes
CREATE UNIQUE INDEX IF NOT EXISTS uq_deduped_deals_unique_key ON deduped_deals(unique_key);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant ON deduped_deals(merchant);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant_id ON deduped_deals(merchant_id);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_valid_to ON deduped_deals(valid_to);
-- GIN index to support zip filtering using @>
CREATE INDEX IF NOT EXISTS idx_deduped_deals_zip_codes_gin ON deduped_deals USING GIN (zip_codes);

-- 4) RPC: get deduped deals by zip with pagination
--     Returns p_zip as zip_code for single-zip compatibility and includes zip_codes array
CREATE OR REPLACE FUNCTION get_deduped_deals_by_zip(
  p_zip TEXT,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
) RETURNS TABLE (
  unique_key TEXT,
  source TEXT,
  item_id TEXT,
  name TEXT,
  merchant_id INTEGER,
  merchant TEXT,
  current_price NUMERIC,
  original_price NUMERIC,
  absolute_savings NUMERIC,
  image_url TEXT,
  description TEXT,
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  cat_one TEXT,
  cat_two TEXT,
  source_id INTEGER,
  zip_code TEXT,
  zip_codes TEXT[]
) LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT
    unique_key,
    source,
    item_id,
    name,
    merchant_id,
    merchant,
    current_price,
    original_price,
    absolute_savings,
    image_url,
    description,
    valid_from,
    valid_to,
    cat_one,
    cat_two,
    source_id,
    p_zip AS zip_code,
    zip_codes
  FROM deduped_deals
  WHERE (zip_codes::text[]) @> ARRAY[p_zip]::text[]
  ORDER BY COALESCE(absolute_savings, 0) DESC, COALESCE(valid_to, now()) DESC
  LIMIT LEAST(p_limit, 200)
  OFFSET GREATEST(p_offset, 0);
$$;

-- 5) Permissions
REVOKE ALL ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) TO anon, authenticated;


