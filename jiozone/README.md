# jio.zone — Merchant Portal

Social commerce referral platform — Phase 1 (F&B & Retail, Mount Austin / Austin Crest, JB)

---

## Quick start

### 1. Prerequisites

- Node.js 18+
- PostgreSQL 14+ running locally
- npm or pnpm

### 2. Clone & install

```bash
cd jiozone
npm install
```

### 3. Database setup

Create the database:
```bash
createdb jiozone
# or via psql:
psql -U postgres -c "CREATE DATABASE jiozone;"
```

Copy env file:
```bash
cp .env.example .env.local
# Edit .env.local — set your DATABASE_URL
```

**Option A — Prisma (recommended):**
```bash
npm run db:generate    # generate Prisma client
npm run db:migrate     # apply schema & run migrations
npm run db:studio      # optional: open Prisma Studio browser UI
```

**Option B — Raw SQL:**
```bash
psql -U postgres -d jiozone -f prisma/schema.sql
```

### 4. Run dev server

```bash
npm run dev
# open http://localhost:3000
```

---

## Project structure

```
src/
  app/
    api/
      merchants/register/route.ts   ← POST /api/merchants/register
    merchant/
      register/page.tsx             ← 5-step registration flow
    layout.tsx
    page.tsx                        ← redirects to /merchant/register
  components/
    forms/
      Step1BusinessInfo.tsx
      Step2StoreProfile.tsx
      Step3Discount.tsx
      Step4Credit.tsx
      Step5Review.tsx
      SuccessScreen.tsx
    layout/
      Topbar.tsx
    ui/
      StepSidebar.tsx
  lib/
    prisma.ts                       ← Prisma client singleton
    validations.ts                  ← Zod schemas per step
  types/
    index.ts                        ← shared types, tier config, halal labels
prisma/
  schema.prisma                     ← Prisma ORM schema
  schema.sql                        ← Raw PostgreSQL DDL (alternative)
```

---

## Database tables

| Table                | Description                                  |
|---------------------|----------------------------------------------|
| `merchants`          | Merchant accounts, credit balance, settings  |
| `merchant_photos`    | Photos linked to merchant                    |
| `discount_rules`     | Custom day/time discount rules               |
| `users`              | Buyer / sharer accounts                      |
| `coupons`            | Referral coupons (auto-generated on click)   |
| `purchases`          | Confirmed purchases via scan                 |
| `credit_topups`      | Merchant top-up records                      |
| `credit_transactions`| Full audit log of credit movements          |

---

## Commission split (on every confirmed purchase)

| Recipient       | Percentage | Notes                           |
|----------------|------------|---------------------------------|
| Buyer discount  | 10%        | Applied at purchase             |
| Referrer        | 8–10%      | Based on user tier              |
| jio.zone        | 5%         | Always deducted                 |

If no referrer → merchant keeps the referrer portion.

---

## User share tiers

| Tier     | Coupons | Commission | Min spend |
|----------|---------|------------|-----------|
| Starter  | 50      | 8.0%       | Register  |
| Bronze   | 100     | 8.5%       | RM 50     |
| Silver   | 300     | 9.0%       | RM 100    |
| Gold     | 1,000   | 9.5%       | RM 200    |
| Platinum | 2,000   | 10.0%      | RM 500    |

---

## Next steps (what to build next)

- [ ] Merchant login & NextAuth session
- [ ] Merchant dashboard (credit balance, scan history, reports)
- [ ] QR scan confirmation screen (merchant scans buyer)
- [ ] Buyer registration & store public page
- [ ] Coupon generation on link click
- [ ] Admin panel (approve merchants, view reports)
- [ ] Photo upload API (store to /public/uploads or S3)
- [ ] WhatsApp notification on low credit
