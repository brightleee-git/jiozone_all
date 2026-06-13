# jio.zone — Payment & Invoice DB Design
# 供下个 session 讨论用

---

## 现有相关表

### merchant_subscriptions (已有)
- 记录订阅状态 (TRIALING/ACTIVE/EXPIRED/CANCELLED)
- 有 starts_at / expires_at
- ⚠️ 缺：付款记录、invoice

### credit_topups (已有)
- 记录充值记录
- ⚠️ 缺：status(PENDING/APPROVED/REJECTED)、receipt_url、gateway 字段、invoice

---

## 建议新增/修改

### 1. invoices 表 (新建)
统一管理所有 invoice，不管是年费还是 credit topup

```sql
CREATE TABLE invoices (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  invoice_no      TEXT UNIQUE NOT NULL,  -- INV-2026-0001 (sequential)
  merchant_id     TEXT NOT NULL REFERENCES merchants(id),
  type            TEXT NOT NULL,         -- 'SUBSCRIPTION' | 'CREDIT_TOPUP'
  ref_id          TEXT,                  -- merchant_subscriptions.id 或 credit_topups.id
  
  -- Amounts
  subtotal        NUMERIC(10,2) NOT NULL,
  transaction_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  total           NUMERIC(10,2) NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'MYR',
  
  -- Payment
  payment_method  TEXT NOT NULL,         -- 'OFFLINE' | 'TOYYIBPAY' | 'BILLPLZ'
  payment_status  TEXT NOT NULL DEFAULT 'PENDING', -- PENDING|PAID|FAILED|REFUNDED
  paid_at         TIMESTAMPTZ,
  
  -- Gateway (预留 ToyyibPay/Billplz)
  gateway_ref     TEXT,                  -- ToyyibPay billCode / ref
  gateway_status  TEXT,                  -- gateway 回传的原始 status
  gateway_payload JSONB,                 -- 完整 webhook payload
  
  -- Offline payment
  receipt_url     TEXT,                  -- 上传的转账收据
  bank_ref        TEXT,                  -- 转账 reference number
  
  -- Admin
  approved_by     TEXT REFERENCES admins(id),
  approved_at     TIMESTAMPTZ,
  rejected_reason TEXT,
  notes           TEXT,
  
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoices_merchant ON invoices(merchant_id);
CREATE INDEX idx_invoices_type     ON invoices(type);
CREATE INDEX idx_invoices_status   ON invoices(payment_status);
CREATE INDEX idx_invoices_no       ON invoices(invoice_no);
```

### 2. invoice_no sequence (自动生成)
```sql
CREATE SEQUENCE invoice_seq START 1;

-- Function to generate invoice number
CREATE OR REPLACE FUNCTION next_invoice_no()
RETURNS TEXT AS $$
BEGIN
  RETURN 'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('invoice_seq')::TEXT, 5, '0');
END;
$$ LANGUAGE plpgsql;
-- Result: INV-2026-00001, INV-2026-00002 ...
```

### 3. credit_topups 表修改 (已有，需加字段)
```sql
ALTER TABLE credit_topups
  ADD COLUMN IF NOT EXISTS invoice_id     TEXT REFERENCES invoices(id),
  ADD COLUMN IF NOT EXISTS status         TEXT NOT NULL DEFAULT 'PENDING',
  -- PENDING | APPROVED | REJECTED
  ADD COLUMN IF NOT EXISTS requested_amount NUMERIC(10,2),
  -- merchant 申请金额 (credit_added = requested_amount * 50%)
  ADD COLUMN IF NOT EXISTS approved_by    TEXT REFERENCES admins(id),
  ADD COLUMN IF NOT EXISTS approved_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_reason TEXT;
```

### 4. merchant_subscriptions 表修改 (已有，需加字段)
```sql
ALTER TABLE merchant_subscriptions
  ADD COLUMN IF NOT EXISTS invoice_id TEXT REFERENCES invoices(id);
  -- 关联付款 invoice
```

---

## 流程设计 (待你确认)

### 年费流程
```
Merchant 注册
  → 创建 invoice (type=SUBSCRIPTION, status=PENDING)
  → Merchant 选择付款方式
    → Offline: 上传收据 → Admin 审核 → invoice status=PAID → subscription ACTIVE
    → Online (ToyyibPay): 跳转付款 → webhook → invoice status=PAID → subscription ACTIVE
```

### Credit Topup 流程
```
Merchant Dashboard 申请充值
  → 创建 credit_topup + invoice (type=CREDIT_TOPUP, status=PENDING)
  → Merchant 选择付款方式
    → Offline: 上传收据 → Admin 审核 → invoice PAID → credit_balance += amount
    → Online: 付款 → webhook → invoice PAID → credit_balance += amount (auto)
```

---

## Invoice 显示内容

```
────────────────────────────────
         jio.zone
────────────────────────────────
Invoice No:  INV-2026-00001
Date:        04 May 2026
Merchant:    Madhen

Description:            Amount
────────────────────────────────
Standard Plan (1 year)  RM 1,000.00
Transaction fee         RM 2.00
────────────────────────────────
TOTAL                   RM 1,002.00

Payment Method: Offline Bank Transfer
Bank: Alliance Bank
Account: Face One Enterprise
Account No: 01185-0-01-302145-8
Reference: [merchant fills in]

Status: PENDING PAYMENT
────────────────────────────────
```

---

## 银行账号 (Alliance Bank)
```
Bank:           Alliance Bank
Account Name:   Face One Enterprise  
Account No:     01185-0-01-302145-8
```
⚠️ 存在 .env 或 admin settings，不要 hardcode 进代码

建议加进 .env:
```
BANK_NAME=Alliance Bank
BANK_ACCOUNT_NAME=Face One Enterprise
BANK_ACCOUNT_NO=01185-0-01-302145-8
```

---

## ToyyibPay 预留

### Webhook endpoint (待实现)
```
POST /api/webhooks/toyyibpay
```

### ToyyibPay 需要的 .env
```
TOYYIBPAY_USER_SECRET_KEY=***
TOYYIBPAY_CATEGORY_CODE=***
TOYYIBPAY_BASE_URL=https://toyyibpay.com
```

### Transaction fee
- ToyyibPay FPX: RM1.00 flat
- 你 charge merchant: RM2.00
- 你赚: RM1.00 per transaction (cover your cost + buffer)

---

## 待讨论的问题

1. **注册后立即要求付年费，还是先 PENDING 等 admin approve 资料，approve 后才付费？**
   - 方案 A: 注册 → 付年费 → Admin 审核资料+收款 → ACTIVE
   - 方案 B: 注册 → Admin 审核资料 → Approve 后提示付年费 → 付费 → ACTIVE
   - 方案 C: 注册 → FREE_TRIAL 60天 → Trial 到期前提示升级付费

2. **年费 invoice 编号跟 topup invoice 编号用同一个 sequence 还是分开？**
   - 建议：同一个 sequence，type 字段区分

3. **Invoice PDF 要不要生成？**
   - 可以用 html-to-pdf 生成 PDF invoice 供 merchant 下载

4. **Merchant 可以看到自己所有 invoice 历史吗？**
   - 应该要，dashboard 信用&提款 tab 里

