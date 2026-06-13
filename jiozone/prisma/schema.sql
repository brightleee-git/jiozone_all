-- ============================================================
-- jio.zone — PostgreSQL schema
-- Run: psql -U postgres -d jiozone -f schema.sql
-- Or:  createdb jiozone && psql jiozone -f schema.sql
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE halal_status AS ENUM (
  'HALAL_MALAY_OWNER',
  'HALAL_NON_MALAY_OWNER',
  'NOT_HALAL'
);

CREATE TYPE merchant_category AS ENUM ('FNB', 'RETAIL');

CREATE TYPE merchant_status AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');

CREATE TYPE payout_method AS ENUM ('DUITNOW', 'BANK_TRANSFER');

CREATE TYPE user_tier AS ENUM (
  'STARTER',
  'BRONZE',
  'SILVER',
  'GOLD',
  'PLATINUM'
);

CREATE TYPE coupon_status AS ENUM ('ACTIVE', 'USED', 'EXPIRED', 'TRANSFERRED');

CREATE TYPE transaction_type AS ENUM (
  'CREDIT_TOPUP',
  'COMMISSION_PAID',
  'PLATFORM_FEE',
  'REFERRAL_EARNED'
);

-- ─── Merchants ────────────────────────────────────────────────────────────────

CREATE TABLE merchants (
  id               TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  email            TEXT        UNIQUE NOT NULL,
  password_hash    TEXT        NOT NULL,
  store_name       TEXT        NOT NULL,
  store_name_zh    TEXT,
  category         merchant_category NOT NULL,
  sub_category     TEXT,
  contact_number   TEXT        NOT NULL,
  whatsapp_number  TEXT,
  address          TEXT        NOT NULL,
  city             TEXT        NOT NULL DEFAULT 'Mount Austin, Johor Bahru',
  latitude         FLOAT,
  longitude        FLOAT,
  description_en   TEXT,
  description_zh   TEXT,
  business_hours   TEXT,
  halal_status     halal_status NOT NULL,
  status           merchant_status NOT NULL DEFAULT 'PENDING',
  payout_method    payout_method NOT NULL,
  duitnow_id       TEXT,
  bank_name        TEXT,
  bank_account_no  TEXT,
  bank_account_name TEXT,
  credit_balance   NUMERIC(10,2) NOT NULL DEFAULT 0,
  low_credit_alert NUMERIC(10,2) NOT NULL DEFAULT 30,
  default_discount INT          NOT NULL DEFAULT 10,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_merchants_city     ON merchants(city);
CREATE INDEX idx_merchants_status   ON merchants(status);
CREATE INDEX idx_merchants_halal    ON merchants(halal_status);

-- ─── Merchant Photos ─────────────────────────────────────────────────────────

CREATE TABLE merchant_photos (
  id           TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT        NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  url          TEXT        NOT NULL,
  is_cover     BOOLEAN     NOT NULL DEFAULT FALSE,
  "order"      INT         NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_merchant_photos_merchant ON merchant_photos(merchant_id);

-- ─── Discount Rules ───────────────────────────────────────────────────────────

CREATE TABLE discount_rules (
  id           TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT        NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  day_of_week  INT,          -- 0=Sun…6=Sat, NULL=all days
  time_start   TEXT,         -- '15:00'
  time_end     TEXT,         -- '18:00'
  discount     INT         NOT NULL,  -- percent
  item_scope   TEXT,         -- NULL = storewide
  is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_discount_rules_merchant ON discount_rules(merchant_id);

-- ─── Users (buyers/sharers) ───────────────────────────────────────────────────

CREATE TABLE users (
  id                TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  email             TEXT        UNIQUE,
  phone             TEXT        UNIQUE,
  name              TEXT,
  avatar_url        TEXT,
  google_id         TEXT        UNIQUE,
  facebook_id       TEXT        UNIQUE,
  tier              user_tier   NOT NULL DEFAULT 'STARTER',
  total_spent       NUMERIC(10,2) NOT NULL DEFAULT 0,
  commission_wallet NUMERIC(10,2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_tier ON users(tier);

-- ─── Coupons ─────────────────────────────────────────────────────────────────

CREATE TABLE coupons (
  id           TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  code         TEXT         UNIQUE NOT NULL DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT         NOT NULL REFERENCES merchants(id),
  sharer_id    TEXT         NOT NULL REFERENCES users(id),
  buyer_id     TEXT         REFERENCES users(id),
  discount_pct INT          NOT NULL,
  status       coupon_status NOT NULL DEFAULT 'ACTIVE',
  expires_at   TIMESTAMPTZ  NOT NULL,
  used_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupons_merchant ON coupons(merchant_id);
CREATE INDEX idx_coupons_sharer   ON coupons(sharer_id);
CREATE INDEX idx_coupons_code     ON coupons(code);
CREATE INDEX idx_coupons_status   ON coupons(status);

-- ─── Purchases ────────────────────────────────────────────────────────────────

CREATE TABLE purchases (
  id           TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT        NOT NULL REFERENCES merchants(id),
  user_id      TEXT        NOT NULL REFERENCES users(id),
  coupon_id    TEXT        UNIQUE REFERENCES coupons(id),
  amount       NUMERIC(10,2) NOT NULL,
  discount_pct INT         NOT NULL,
  discount_amt NUMERIC(10,2) NOT NULL,
  final_amount NUMERIC(10,2) NOT NULL,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scan_code    TEXT        UNIQUE NOT NULL
);

CREATE INDEX idx_purchases_merchant ON purchases(merchant_id);
CREATE INDEX idx_purchases_user     ON purchases(user_id);

-- ─── Credit Topups ────────────────────────────────────────────────────────────

CREATE TABLE credit_topups (
  id           TEXT         PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT         NOT NULL REFERENCES merchants(id),
  amount       NUMERIC(10,2) NOT NULL,
  credit_added NUMERIC(10,2) NOT NULL,   -- 50% of amount
  payout_method payout_method NOT NULL,
  reference    TEXT,
  confirmed_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_topups_merchant ON credit_topups(merchant_id);

-- ─── Credit Transactions ─────────────────────────────────────────────────────

CREATE TABLE credit_transactions (
  id           TEXT             PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  merchant_id  TEXT             REFERENCES merchants(id),
  user_id      TEXT             REFERENCES users(id),
  purchase_id  TEXT             REFERENCES purchases(id),
  type         transaction_type NOT NULL,
  amount       NUMERIC(10,2)    NOT NULL,
  description  TEXT,
  created_at   TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_txn_merchant ON credit_transactions(merchant_id);
CREATE INDEX idx_txn_user     ON credit_transactions(user_id);

-- ─── Auto-update updated_at ───────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER merchants_updated_at
  BEFORE UPDATE ON merchants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Tier upgrade function ────────────────────────────────────────────────────
-- Call this after every confirmed purchase to auto-upgrade user tier

CREATE OR REPLACE FUNCTION upgrade_user_tier(p_user_id TEXT)
RETURNS void AS $$
DECLARE
  v_spent NUMERIC;
BEGIN
  SELECT total_spent INTO v_spent FROM users WHERE id = p_user_id;
  UPDATE users SET tier = CASE
    WHEN v_spent >= 500 THEN 'PLATINUM'
    WHEN v_spent >= 200 THEN 'GOLD'
    WHEN v_spent >= 100 THEN 'SILVER'
    WHEN v_spent >= 50  THEN 'BRONZE'
    ELSE 'STARTER'
  END::user_tier
  WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;
