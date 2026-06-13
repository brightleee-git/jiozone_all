-- ============================================================
-- jio.zone — Migration v7
-- Adds: User password auth fields + merchant_likes table
-- Run: psql -U postgres -d jiozone -f migration_v7.sql
-- ============================================================

-- 1. Add auth fields to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash          TEXT,
  ADD COLUMN IF NOT EXISTS reset_password_token   TEXT,
  ADD COLUMN IF NOT EXISTS reset_password_expires TIMESTAMPTZ;

-- Unique index on reset token (only when not null)
CREATE UNIQUE INDEX IF NOT EXISTS users_reset_password_token_key
  ON users(reset_password_token)
  WHERE reset_password_token IS NOT NULL;

-- 2. Merchant Likes table
CREATE TABLE IF NOT EXISTS merchant_likes (
  id          TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id     TEXT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  merchant_id TEXT        NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, merchant_id)
);

CREATE INDEX IF NOT EXISTS idx_merchant_likes_user     ON merchant_likes(user_id);
CREATE INDEX IF NOT EXISTS idx_merchant_likes_merchant ON merchant_likes(merchant_id);

-- Done
SELECT 'migration_v7 done' AS status;
