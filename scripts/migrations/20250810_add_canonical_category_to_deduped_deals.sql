-- Add canonical_category to deduped_deals and RPC so the app can consume a stable taxonomy from the DB

-- 1) Helper function to compute canonical category from cat_one/cat_two
CREATE OR REPLACE FUNCTION map_canonical_category(p_cat_one TEXT, p_cat_two TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  c1 TEXT := lower(coalesce(trim(p_cat_one), ''));
  c2 TEXT := lower(coalesce(trim(p_cat_two), ''));
  src TEXT := btrim(c1 || ' ' || c2);
BEGIN
  IF src = '' THEN RETURN 'OTHER'; END IF;

  -- Pets first
  IF src LIKE '%pet%' OR src LIKE '%animal%' THEN RETURN 'PET SUPPLIES'; END IF;

  -- Food
  IF src LIKE '%produce%' OR src LIKE '%fruit%' OR src LIKE '%vegetable%' THEN RETURN 'PRODUCE'; END IF;
  IF src LIKE '%meat%' OR src LIKE '%beef%' OR src LIKE '%chicken%' OR src LIKE '%pork%' OR src LIKE '%turkey%' OR src LIKE '%deli%'
  THEN RETURN 'MEAT'; END IF;
  IF src LIKE '%seafood%' OR src LIKE '%fish%' OR src LIKE '%salmon%' OR src LIKE '%tuna%' OR src LIKE '%shrimp%'
  THEN RETURN 'SEAFOOD'; END IF;
  IF src LIKE '%dairy%' OR src LIKE '%milk%' OR src LIKE '%cheese%' OR src LIKE '%egg%' OR src LIKE '%butter%' OR src LIKE '%yogurt%' OR src LIKE '%cream%'
  THEN RETURN 'DAIRY & EGGS'; END IF;
  IF src LIKE '%bakery%' OR src LIKE '%bread%' OR src LIKE '%pastry%' OR src LIKE '%donut%' OR src LIKE '%bagel%' OR src LIKE '%bun%'
  THEN RETURN 'BAKERY'; END IF;
  IF src LIKE '%pantry%' OR src LIKE '%canned%' OR src LIKE '%sauce%' OR src LIKE '%oil%' OR src LIKE '%spice%' OR src LIKE '%cereal%' OR src LIKE '%grain%'
     OR src LIKE '%food items%' OR src LIKE '%food item%' OR src LIKE '%grocery%' OR src LIKE '%groceries%' OR src = 'food'
  THEN RETURN 'PANTRY'; END IF;
  IF src LIKE '%frozen%' OR src LIKE '%ice cream%'
  THEN RETURN 'FROZEN'; END IF;
  -- Guard: tobacco products should never be beverages (use cat_two)
  IF c2 LIKE '%tobacco%'
  THEN RETURN 'OTHER'; END IF;
  -- Potty/diapers/baby bathing → Personal Care
  IF c2 LIKE '%potty%' OR c2 LIKE '%diaper%' OR c2 LIKE '%bathing%' OR c2 LIKE '%bath%'
  THEN RETURN 'PERSONAL CARE'; END IF;
  -- Kitchen goods: kitchen/dining broad bucket or kitchen/dining context with explicit drinkware/cookware terms
  IF (
       c1 LIKE '%kitchen%' OR c2 LIKE '%kitchen%' OR c2 LIKE '%dining%'
     ) AND (
       src LIKE '%drinkware%' OR src LIKE '%bottle%' OR src LIKE '%hydration%' OR src LIKE '%thermos%'
       OR src LIKE '%mug%' OR src LIKE '%tumbler%' OR src LIKE '%straw%' OR src LIKE '%cup%'
       OR src LIKE '%cookware%' OR src LIKE '%bakeware%' OR src LIKE '%utensil%' OR src LIKE '%cutlery%' OR src LIKE '%knife%'
     )
  THEN RETURN 'KITCHEN GOODS'; END IF;
  -- Broad Kitchen & Dining bucket
  IF c2 LIKE '%kitchen%' OR c2 LIKE '%dining%'
  THEN RETURN 'KITCHEN GOODS'; END IF;
  -- Edge case: water bottles/drinkware misfiled under beverages go to KITCHEN GOODS
  IF lower(c2) LIKE '%beverage%' AND (
       lower(src) LIKE '%water bottle%' OR lower(src) LIKE '%hydration bottle%' OR lower(src) LIKE '%sports bottle%'
       OR lower(src) LIKE '%travel mug%' OR lower(src) LIKE '%tumbler%' OR lower(src) LIKE '%thermos%'
     )
  THEN RETURN 'KITCHEN GOODS'; END IF;
  -- Beverages: explicit DB bucket or beverage terms
  IF lower(c2) = 'beverages' OR c2 LIKE '%beverage%' OR c2 LIKE '%drink%' OR c2 LIKE '%juice%' OR c2 LIKE '%coffee%' OR c2 LIKE '%tea%' OR c2 LIKE '%soda%'
  THEN RETURN 'BEVERAGES'; END IF;
  -- Household Supplies defaults to Cleaning Supplies
  IF c2 LIKE '%household supplies%'
  THEN RETURN 'CLEANING SUPPLIES'; END IF;
  IF src LIKE '%snack%' OR src LIKE '%candy%' OR src LIKE '%cookie%' OR src LIKE '%cracker%' OR src LIKE '%nut%'
  THEN RETURN 'SNACKS'; END IF;

  -- Household essentials
  IF src LIKE '%cleaning%' OR src LIKE '%detergent%' OR src LIKE '%cleaner%' OR src LIKE '%bleach%' OR src LIKE '%dish%'
  THEN RETURN 'CLEANING SUPPLIES'; END IF;
  IF src LIKE '%paper%' OR src LIKE '%tissue%' OR src LIKE '%napkin%' OR src LIKE '%toilet%'
  THEN RETURN 'PAPER PRODUCTS'; END IF;
  IF src LIKE '%laundry%'
  THEN RETURN 'LAUNDRY'; END IF;
  IF src LIKE '%personal care%' OR src LIKE '%shampoo%' OR src LIKE '%toothpaste%' OR src LIKE '%deodorant%' OR src LIKE '%lotion%' OR src LIKE '%soap%'
  THEN RETURN 'PERSONAL CARE'; END IF;

  RETURN 'OTHER';
END;
$$;

-- 2) Drop dependent RPC and recreate materialized view with canonical_category
DROP FUNCTION IF EXISTS get_deduped_deals_by_zip(TEXT, INTEGER, INTEGER);
DROP MATERIALIZED VIEW IF EXISTS deduped_deals;

CREATE MATERIALIZED VIEW deduped_deals AS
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
  map_canonical_category(i.cat_one, i.cat_two) AS canonical_category,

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

-- 3) Indexes (retain existing)
CREATE UNIQUE INDEX IF NOT EXISTS uq_deduped_deals_unique_key ON deduped_deals(unique_key);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant ON deduped_deals(merchant);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_merchant_id ON deduped_deals(merchant_id);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_valid_to ON deduped_deals(valid_to);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_zip_codes_gin ON deduped_deals USING GIN (zip_codes);
CREATE INDEX IF NOT EXISTS idx_deduped_deals_canonical_category ON deduped_deals(canonical_category);

-- 4) Recreate RPC including canonical_category in result set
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
  canonical_category TEXT,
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
    canonical_category,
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


