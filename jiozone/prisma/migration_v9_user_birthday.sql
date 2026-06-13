-- ============================================================
-- jio.zone — Migration v9
-- Adds: users.birthday (DATE, nullable)
-- Run in Supabase SQL Editor
-- ============================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS birthday DATE;
