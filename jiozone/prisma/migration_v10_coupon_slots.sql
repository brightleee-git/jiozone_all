-- ============================================================
-- jio.zone — Migration v10
-- Adds: coupons.share_claim_limit, coupons.share_claimed_count
-- Run in Supabase SQL Editor
-- ============================================================

ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS share_claim_limit   INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS share_claimed_count INT NOT NULL DEFAULT 0;
