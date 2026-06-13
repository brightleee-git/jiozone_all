-- ============================================================
-- jio.zone — Migration v5
-- Changes:
--   1. invoice_sequences table + next_invoice_no() function
--   2. invoices table (CREDIT_TOPUP + SUBSCRIPTION)
--   3. credit_topups — new columns (status, receipt, gateway etc.)
--
-- Credit logic: 100% of top-up amount goes into Promotion Credits.
-- credit_added = amount (not 50%).
-- The credit pool is merchant's marketing budget; deducted on
-- coupon redemption to pay Referral Rewards + Service Fee.
-- ============================================================

-- ── 1. Invoice number sequence (per-year, resets Jan 1) ──────
-- Format: INV-2026-00000001 (8 digits, resets each year)

CREATE TABLE IF NOT EXISTS invoice_sequences (
  year     INT    PRIMARY KEY,
  last_seq BIGINT NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION next_invoice_no()
RETURNS TEXT AS $$
DECLARE
  v_year INT := EXTRACT(YEAR FROM NOW())::INT;
  v_seq  BIGINT;
BEGIN
  INSERT INTO invoice_sequences (year, last_seq)
  VALUES (v_year, 1)
  ON CONFLICT (year) DO UPDATE
    SET last_seq = invoice_sequences.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN 'INV-' || v_year::TEXT || '-' || LPAD(v_seq::TEXT, 8, '0');
END;
$$ LANGUAGE plpgsql;

-- ── 2. invoices table ─────────────────────────────────────────

CREATE TABLE IF NOT EXISTS invoices (
  id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  invoice_no       TEXT UNIQUE NOT NULL,
  merchant_id      TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,

  -- What this invoice covers
  type             TEXT NOT NULL,     -- 'SUBSCRIPTION' | 'CREDIT_TOPUP'
  ref_id           TEXT,              -- credit_topups.id or merchant_subscriptions.id

  -- Amounts
  subtotal         NUMERIC(10,2) NOT NULL,
  transaction_fee  NUMERIC(10,2) NOT NULL DEFAULT 0,
  total            NUMERIC(10,2) NOT NULL,
  currency         TEXT NOT NULL DEFAULT 'MYR',

  -- Payment
  payment_method   TEXT NOT NULL,     -- 'OFFLINE' | 'TOYYIBPAY' | 'BILLPLZ'
  payment_status   TEXT NOT NULL DEFAULT 'PENDING',
  -- PENDING | PAID | FAILED | REFUNDED
  paid_at          TIMESTAMPTZ,

  -- Offline payment
  receipt_url      TEXT,              -- uploaded bank receipt image
  bank_ref         TEXT,              -- merchant's bank transfer reference

  -- Online gateway (reserved — Phase 2)
  gateway_ref      TEXT,
  gateway_status   TEXT,
  gateway_payload  JSONB,

  -- Admin approval (offline flow)
  approved_by      TEXT REFERENCES admins(id),
  approved_at      TIMESTAMPTZ,
  rejected_reason  TEXT,

  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_merchant ON invoices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_type     ON invoices(type);
CREATE INDEX IF NOT EXISTS idx_invoices_status   ON invoices(payment_status);
CREATE INDEX IF NOT EXISTS idx_invoices_no       ON invoices(invoice_no);
CREATE INDEX IF NOT EXISTS idx_invoices_created  ON invoices(created_at DESC);

-- ── 3. credit_topups — add new columns ───────────────────────
-- Note: credit_added = amount (100% of top-up is Promotion Credits)

ALTER TABLE credit_topups
  ADD COLUMN IF NOT EXISTS invoice_id      TEXT UNIQUE REFERENCES invoices(id),
  ADD COLUMN IF NOT EXISTS status          TEXT NOT NULL DEFAULT 'PENDING',
  -- PENDING | APPROVED | REJECTED
  ADD COLUMN IF NOT EXISTS receipt_url     TEXT,
  ADD COLUMN IF NOT EXISTS bank_ref        TEXT,
  ADD COLUMN IF NOT EXISTS rejected_reason TEXT,
  ADD COLUMN IF NOT EXISTS approved_by     TEXT REFERENCES admins(id),
  ADD COLUMN IF NOT EXISTS approved_at     TIMESTAMPTZ,
  -- Online gateway (reserved — Phase 2)
  ADD COLUMN IF NOT EXISTS gateway         TEXT NOT NULL DEFAULT 'OFFLINE',
  -- 'OFFLINE' | 'TOYYIBPAY' | 'BILLPLZ'
  ADD COLUMN IF NOT EXISTS gateway_ref     TEXT,
  ADD COLUMN IF NOT EXISTS gateway_payload JSONB;

CREATE INDEX IF NOT EXISTS idx_credit_topups_status  ON credit_topups(status);
CREATE INDEX IF NOT EXISTS idx_credit_topups_invoice ON credit_topups(invoice_id);
CREATE INDEX IF NOT EXISTS idx_credit_topups_created ON credit_topups(created_at DESC);
