-- Add required unique index to allow REFRESH MATERIALIZED VIEW CONCURRENTLY
CREATE UNIQUE INDEX IF NOT EXISTS uq_deduped_deals_unique_key
  ON deduped_deals(unique_key);


