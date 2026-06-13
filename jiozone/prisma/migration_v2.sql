-- ============================================================
-- jio.zone — Migration v2
-- Run this if you already ran schema.sql (v1)
-- psql -U postgres -d jiozone -f migration_v2.sql
-- ============================================================

-- 1. Add PhotoType enum
CREATE TYPE photo_type AS ENUM ('LOGO', 'BANNER', 'GALLERY');

-- 2. Add new columns to merchants
ALTER TABLE merchants
  ADD COLUMN IF NOT EXISTS store_name_ms   TEXT,
  ADD COLUMN IF NOT EXISTS description_ms  TEXT;

-- 3. Add type column to merchant_photos
ALTER TABLE merchant_photos
  ADD COLUMN IF NOT EXISTS type photo_type NOT NULL DEFAULT 'GALLERY';

-- Done!
SELECT 'Migration v2 applied successfully.' AS result;
