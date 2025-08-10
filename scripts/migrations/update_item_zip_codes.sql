-- Migration: Update zip_code field in item table
-- Date: 2025-01-09
-- Description: Populate zip_code field in item table from api_results

-- Update all items with zip_codes from linked api_results
UPDATE item 
SET zip_code = ar.zip_code
FROM api_results ar
WHERE item.api_results_id = ar.id
  AND item.zip_code IS NULL
  AND ar.zip_code IS NOT NULL;

-- Create index for better query performance on zip_code
CREATE INDEX IF NOT EXISTS idx_item_zip_code ON item(zip_code);

-- Verify the update
DO $$ 
DECLARE 
    updated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO updated_count 
    FROM item 
    WHERE zip_code IS NOT NULL;
    
    RAISE NOTICE 'Migration completed. Items with zip_code: %', updated_count;
END $$;
