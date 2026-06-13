-- ============================================================
-- jio.zone — Migration v8
-- Adds: ScenarioType enum, DiscountSource enum
--       merchant_scenarios, merchant_schedule,
--       merchant_discount_matrix tables
--       Purchase: scenario columns
--       Indexes for performance
-- Run in Supabase SQL Editor
-- ============================================================

-- ─── Enums ────────────────────────────────────────────────

CREATE TYPE IF NOT EXISTS "ScenarioType" AS ENUM ('PEAK', 'NORMAL', 'QUIET');
CREATE TYPE IF NOT EXISTS "DiscountSource" AS ENUM ('SCENARIO_MATRIX', 'COUPON', 'NONE');

-- ─── Merchant Scenarios ───────────────────────────────────
-- 3 rows per merchant (PEAK, NORMAL, QUIET)
-- Stores label only — actual discount rates in matrix table

CREATE TABLE IF NOT EXISTS merchant_scenarios (
  id            TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id   TEXT        NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  scenario_type "ScenarioType" NOT NULL,
  label         TEXT,                        -- optional custom label
  is_active     BOOLEAN     NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(merchant_id, scenario_type)
);

CREATE INDEX IF NOT EXISTS idx_merchant_scenarios_merchant
  ON merchant_scenarios(merchant_id);

-- ─── Merchant Schedule ────────────────────────────────────
-- Weekly grid: each row = 1 hour slot in 1 day
-- schedule_type: 'WEEKDAY' (Mon-Fri) or 'WEEKEND_PH' (Sat/Sun/PH)
-- day_of_week:   1-5 for WEEKDAY, 0=Sun 6=Sat 99=PH for WEEKEND_PH
-- hour_slot:     0-23

CREATE TABLE IF NOT EXISTS merchant_schedule (
  id            TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id   TEXT        NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  schedule_type TEXT        NOT NULL,  -- 'WEEKDAY' | 'WEEKEND_PH'
  day_of_week   INT         NOT NULL,  -- 0,1-6,99
  hour_slot     INT         NOT NULL,  -- 0-23
  scenario_type "ScenarioType" NOT NULL,
  UNIQUE(merchant_id, schedule_type, day_of_week, hour_slot)
);

-- Critical index: used on every scan to determine current scenario
CREATE INDEX IF NOT EXISTS idx_merchant_schedule_lookup
  ON merchant_schedule(merchant_id, schedule_type, day_of_week, hour_slot);

-- ─── Merchant Discount Matrix ─────────────────────────────
-- VIP tier × scenario = discount %
-- vip_tier_id = NULL means non-VIP / regular customer row

CREATE TABLE IF NOT EXISTS merchant_discount_matrix (
  id          TEXT    PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id TEXT    NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  vip_tier_id TEXT    REFERENCES merchant_vip_tiers(id) ON DELETE CASCADE,
  peak_pct    INT     NOT NULL DEFAULT 0,   -- discount% during PEAK
  normal_pct  INT     NOT NULL DEFAULT 0,   -- discount% during NORMAL
  quiet_pct   INT     NOT NULL DEFAULT 0,   -- discount% during QUIET
  UNIQUE(merchant_id, vip_tier_id)
);

-- Fast lookup: merchant + VIP tier → discount rates
CREATE INDEX IF NOT EXISTS idx_discount_matrix_lookup
  ON merchant_discount_matrix(merchant_id, vip_tier_id);

-- ─── Purchase: add scenario columns ───────────────────────

ALTER TABLE purchases
  ADD COLUMN IF NOT EXISTS scenario_type     "ScenarioType",
  ADD COLUMN IF NOT EXISTS discount_source   "DiscountSource" NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS vip_tier_id       TEXT REFERENCES merchant_vip_tiers(id),
  ADD COLUMN IF NOT EXISTS is_override       BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS original_scenario "ScenarioType";

-- Reporting indexes on purchases
CREATE INDEX IF NOT EXISTS idx_purchases_merchant_date
  ON purchases(merchant_id, confirmed_at DESC);

CREATE INDEX IF NOT EXISTS idx_purchases_merchant_scenario
  ON purchases(merchant_id, scenario_type);

CREATE INDEX IF NOT EXISTS idx_purchases_merchant_source
  ON purchases(merchant_id, discount_source);

-- ─── MerchantVipTier: add index ───────────────────────────

CREATE INDEX IF NOT EXISTS idx_vip_tiers_merchant_active
  ON merchant_vip_tiers(merchant_id, is_active);

-- ─── MerchantCustomer: add composite index ────────────────
-- Fast lookup at scan time: merchant + user

CREATE INDEX IF NOT EXISTS idx_merchant_customers_lookup
  ON merchant_customers(merchant_id, user_id);

-- ─── Lookup: add PH index ─────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_lookups_ph
  ON lookups(type, country, is_active);

-- ─── CreditTransaction: add reporting index ───────────────

CREATE INDEX IF NOT EXISTS idx_credit_tx_merchant_date
  ON credit_transactions(merchant_id, created_at DESC);

-- ─── Seed: default 3 scenarios for existing merchants ─────
-- Run this AFTER creating the table
-- Creates PEAK/NORMAL/QUIET rows for all existing active merchants

INSERT INTO merchant_scenarios (merchant_id, scenario_type, label, is_active)
SELECT
  m.id,
  s.scenario_type::"ScenarioType",
  s.label,
  true
FROM merchants m
CROSS JOIN (
  VALUES
    ('PEAK',   'Peak Hours'),
    ('NORMAL', 'Normal Hours'),
    ('QUIET',  'Quiet Hours')
) AS s(scenario_type, label)
WHERE m.status = 'ACTIVE'
ON CONFLICT (merchant_id, scenario_type) DO NOTHING;

-- ─── Seed: default non-VIP matrix row for existing merchants ──
-- Creates the "no VIP" row (vip_tier_id = NULL) with 0% for all scenarios

INSERT INTO merchant_discount_matrix (merchant_id, vip_tier_id, peak_pct, normal_pct, quiet_pct)
SELECT id, NULL, 0, 0, 0
FROM merchants
WHERE status = 'ACTIVE'
ON CONFLICT (merchant_id, vip_tier_id) DO NOTHING;

-- Done
SELECT 'migration_v8 done' AS status;
