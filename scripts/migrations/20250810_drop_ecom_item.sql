-- Drop ecom_item and update dependent objects
-- Safe, idempotent migration to remove the e-commerce items table and
-- keep downstream features working without it.

-- 1) Drop dependent function and materialized view (if they exist)
DROP FUNCTION IF EXISTS get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER);
DROP MATERIALIZED VIEW IF EXISTS deduped_deals;

-- 2) Drop the ecom_item table and all dependent constraints/objects
--    (FKs on user_* tables will be removed automatically)
DROP TABLE IF EXISTS ecom_item CASCADE;

-- 3) Recreate the deduped_deals materialized view (items-only, aggregated zip_codes, categories)

-- Helper ensures a stable unique key across grouped attributes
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

CREATE MATERIALIZED VIEW IF NOT EXISTS deduped_deals AS
SELECT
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
  MIN(i.id) AS source_id,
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

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS uq_deduped_deals_unique_key ON deduped_deals(unique_key);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant ON deduped_deals(merchant);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant_id ON deduped_deals(merchant_id);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_valid_to ON deduped_deals(valid_to);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_zip_codes_gin ON deduped_deals USING GIN (zip_codes);

-- 4) Recreate the RPC against the updated materialized view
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

REVOKE ALL ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER) TO anon, authenticated;

-- Notes:
-- - Columns such as user_saved_items.ecom_item_id remain but now lack FKs.
--   They can be dropped in a follow-up migration if desired.
-- - Any runtime code that directly queries the ecom_item table should be
--   updated or removed, as the table no longer exists.


