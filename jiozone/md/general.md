# jio.zone — Project Context Document
**Version:** Phase 1 Active Development  
**Last Updated:** May 2026  
**Target Area:** Mount Austin & Austin Crest, Johor Bahru, Malaysia  
**Tech Stack:** Next.js 15, PostgreSQL, Prisma, NextAuth, TailwindCSS, TypeScript

---

## 1. Business Description

jio.zone is a **social commerce + customer relationship platform** for local merchants (F&B & Retail). It combines:

1. **Referral sharing** — Buyers share store links → friends get coupons → referrer earns commission
2. **Customer database** — Every scan builds merchant's customer records
3. **VIP loyalty system** — Frequent customers unlock VIP tiers → get exclusive coupons
4. **Coupon marketplace** — VIP coupons can be gifted or sold (Phase 3)

### Commission Split (on every confirmed purchase with coupon)
| Recipient | % | Notes |
|---|---|---|
| Buyer discount | 10% | Applied at purchase |
| Referrer commission | 8–10% | Based on user tier, kept by merchant if no referrer |
| Platform fee | 5% | Always deducted from merchant credit pool |

### User Share Tiers (platform-wide, based on total spend)
| Tier | Coupons/share | Commission | Min Spend |
|---|---|---|---|
| Starter | 50 | 8.0% | Register |
| Bronze | 100 | 8.5% | RM 50 |
| Silver | 300 | 9.0% | RM 100 |
| Gold | 1,000 | 9.5% | RM 200 |
| Platinum | 2,000 | 10.0% | RM 500 |

### Merchant Credit Pool
- Merchant tops up → 50% goes into credit pool
- Credit pool pays: referrer commission + platform fee + VIP payouts
- Low credit → warning shown on store page, coupon generation paused
- Zero credit → coupons disabled, but check-in scan still works (free)

### Two Types of Scan
1. **Coupon scan** — Confirms purchase, triggers discount + commission, deducts credit pool
2. **Check-in scan** — Builds MerchantCustomer relationship, free, no credit needed

### Merchant VIP System
- Each merchant sets their own VIP tiers (visit count or spend threshold)
- VIP customers get exclusive coupons monthly
- VIP coupons can be transferred (gift) — Phase 1
- VIP coupons can be sold — Phase 3 (requires platform wallet)
- When VIP coupon is used after transfer, payout goes to original VIP from merchant credit pool

### Business Model
- **Revenue 1:** 5% platform fee on every coupon-confirmed purchase
- **Revenue 2:** Merchant annual fee ~RM 1,000/year for CRM dashboard
- **Revenue 3:** VIP coupon transfer/sale commission (Phase 3)

### Key Design Decisions
- Each country = separate DB (MY now, SG/VN/TH later — data sovereignty)
- No Branch concept — merchants register independently, optional MerchantGroup (Phase 2)
- group_id field reserved in Merchant table (null for now)
- Coupon transfer: commission always stays with original sharer
- No anti-fraud needed — cheating costs real money from credit pool
- Plain check-in (no coupon) = free, builds customer database

---

## 2. System Flow Diagrams

```mermaid
flowchart TD
    A[New Visitor] --> B[Register / Login\nGoogle / FB / OTP]
    B --> C[Visit Store & Pay Merchant]
    C --> D[Merchant Scans Buyer QR]
    D --> E{Has Coupon?}
    E -->|Yes| F[Trigger: Discount + Commission\nDeduct Credit Pool]
    E -->|No| G[Check-in: Build MerchantCustomer\nFree - No Credit Needed]
    F --> H[Buyer Can Share Store Link]
    G --> H
    H --> I[Friend Clicks Link]
    I --> J[Coupon Auto-Generated\n1 month expiry, single use]
    J --> K[Friend Becomes Buyer]
    K --> C
```

```mermaid
flowchart LR
    A[Merchant Tops Up\nRM 200] --> B[Credit Pool\nRM 100 - 50%]
    C[Confirmed Purchase\nRM 100] --> D{Split}
    D --> E[Buyer Discount\n10% = RM 10]
    D --> F[Referrer Wallet\n8-10% = RM 8-10]
    D --> G[Platform Fee\n5% = RM 5]
    B --> D
```

```mermaid
flowchart TD
    A[VIP Customer] --> B[Receives Monthly\nVIP Coupon]
    B --> C{Use or Transfer?}
    C -->|Use Myself| D[Consume at Store]
    C -->|Gift Friend| E[Transfer to Friend]
    C -->|Sell - Phase 3| F[List on Platform]
    D --> G[Merchant Scans\nCredit Pool Pays VIP\nPlatform Takes %]
    E --> H[Friend Consumes]
    H --> G
```

```mermaid
erDiagram
    Merchant ||--o{ MerchantPhoto : has
    Merchant ||--o{ DiscountRule : has
    Merchant ||--o{ MerchantCustomer : has
    Merchant ||--o{ MerchantVipTier : defines
    Merchant ||--o{ MenuCategory : has
    Merchant ||--o{ Notification : receives
    Merchant ||--o{ CreditTopup : has
    Merchant ||--o{ CreditTransaction : has
    
    MenuCategory ||--o{ MenuItem : contains
    MerchantVipTier ||--o{ MerchantCustomer : assigns
    
    User ||--o{ MerchantCustomer : visits
    User ||--o{ Purchase : makes
    User ||--o{ Coupon : shares
    User ||--o{ CouponTransfer : transfers
    User ||--o{ Notification : receives
    
    Coupon ||--o{ CouponTransfer : tracked
    Coupon ||--|| Purchase : used_in
    
    Purchase ||--o{ CreditTransaction : triggers
```

---

## 3. Database Schema

### Enums
```sql
halal_status:     HALAL_MALAY_OWNER | HALAL_NON_MALAY_OWNER | NOT_HALAL
merchant_category: FNB | RETAIL
merchant_status:   PENDING | ACTIVE | SUSPENDED
payout_method:     DUITNOW | BANK_TRANSFER
photo_type:        LOGO | BANNER | GALLERY
user_tier:         STARTER | BRONZE | SILVER | GOLD | PLATINUM
coupon_status:     ACTIVE | USED | EXPIRED | TRANSFERRED
transaction_type:  CREDIT_TOPUP | COMMISSION_PAID | PLATFORM_FEE | REFERRAL_EARNED
```

### Tables

**Merchant** — Core merchant account
```
id, email, passwordHash, storeName, storeNameZh, storeNameMs
category, subCategory, contactNumber, whatsappNumber
address, country(MY), state, city(Johor Bahru)
latitude, longitude
descriptionEn, descriptionZh, descriptionMs, businessHours
halalStatus, status(PENDING)
payoutMethod, duitnowId, bankName, bankAccountNo, bankAccountName
currency(MYR), timezone(Asia/Kuala_Lumpur)
creditBalance, lowCreditAlert(30), defaultDiscount(10)
group_id (nullable - reserved for Phase 2)
createdAt, updatedAt
```

**MerchantPhoto** — logo / banner / gallery
```
id, merchantId, url, type(LOGO|BANNER|GALLERY), isCover, order, createdAt
```

**DiscountRule** — custom day/time discount rules
```
id, merchantId, dayOfWeek, timeStart, timeEnd, discount, itemScope, isActive
```

**MerchantVipTier** — merchant's VIP level definitions
```
id, merchantId, tierLevel(1/2/3), tierName, tierNameZh, tierNameMs
minVisits, minSpent, monthlyCouponQuota, couponDiscountPct
canTransfer, canSell, isActive, createdAt
```

**MerchantCustomer** — customer relationship record (built on every scan)
```
id, merchantId, userId, vipTierId
visitCount, totalSpent, firstVisit, lastVisit
isVip, vipSince, notes
createdAt, updatedAt
UNIQUE(merchantId, userId)
```

**MenuCategory** — product categories (empty Phase 1, filled Phase 2)
```
id, merchantId, nameEn, nameZh, nameMs, order, isVipOnly, isActive
```

**MenuItem** — products/menu items (empty Phase 1, filled Phase 2)
```
id, merchantId, categoryId, nameEn, nameZh, nameMs
descriptionEn, descriptionZh, imageUrl
price, vipPrice, isAvailable, isVipOnly, minVipTier
stockLimit, stockRemaining, order
createdAt, updatedAt
```

**User** — buyer/sharer accounts
```
id, email, phone, name, avatarUrl, googleId, facebookId
tier(STARTER), totalSpent, commissionWallet
country(MY), currency(MYR), timezone(Asia/Kuala_Lumpur)
createdAt, updatedAt
```

**Coupon** — referral & VIP coupons
```
id, code(unique), merchantId, sharerId, buyerId
discountPct, status(ACTIVE), expiresAt, usedAt
source(SHARE_REFERRAL|MERCHANT_VIP|MERCHANT_CAMPAIGN)
isTransferable(true), isSellable(false)
faceValue, originalHolderId
edition, editionTotal, editionNumber  ← scarcity fields
menuItemId, scope(STOREWIDE|PRODUCT|VIP_TIER|CAMPAIGN)
createdAt
```

**CouponTransfer** — gift/sale transfer records
```
id, couponId, fromUserId, toUserId
transferType(GIFT|SALE), agreedPrice
platformFeePct, platformFeeAmt, vipPayoutAmt
status(PENDING|CONFIRMED|CANCELLED), confirmedAt
createdAt
```

**Purchase** — confirmed purchases
```
id, merchantId, userId, couponId
amount, discountPct, discountAmt, finalAmount
originalAmount, referrerCommission, platformFee, merchantNet
scanType(COUPON|CHECKIN), scanCode(unique)
notes, confirmedAt
```

**CreditTopup** — merchant top-up records
```
id, merchantId, amount, creditAdded(50%), payoutMethod, reference, confirmedAt
```

**CreditTransaction** — full audit log
```
id, merchantId, userId, purchaseId, type, amount, description, createdAt
```

**Notification**
```
id, merchantId, userId, type, titleEn, titleZh, bodyEn, bodyZh
actionUrl, isRead, readAt, createdAt
Types: LOW_CREDIT | NEW_SCAN | VIP_UPGRADE | COUPON_RECEIVED | COUPON_USED | TIER_UPGRADE | NEW_CUSTOMER
```

---

## 4. Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15.3 (App Router, TypeScript) |
| Styling | TailwindCSS 3 + Plus Jakarta Sans font |
| Database | PostgreSQL (via Laragon locally) |
| ORM | Prisma 6 |
| Auth | NextAuth.js 4 (JWT strategy, credentials provider) |
| Validation | Zod + React Hook Form |
| Image processing | Sharp (resize + WebP conversion) |
| Geocoding | Google Geocoding API |
| i18n | Custom (3 files: en.ts / zh.ts / ms.ts) |
| Icons | Lucide React |

### Project Structure
```
src/
  app/
    api/
      auth/[...nextauth]/route.ts   ← NextAuth handler
      merchants/
        register/route.ts           ← POST register
        check-email/route.ts        ← GET email uniqueness check
      upload/route.ts               ← POST photo upload (sharp resize)
      geocode/route.ts              ← GET address → lat/lng
    merchant/
      register/page.tsx             ← 4-step registration
      login/page.tsx                ← Merchant login
      dashboard/
        page.tsx                    ← Server component (session + DB)
        DashboardClient.tsx         ← Client component (UI)
    layout.tsx                      ← Root layout (SessionWrapper + LangProvider)
    page.tsx                        ← Redirects to /merchant/register
  components/
    forms/
      Step1BusinessInfo.tsx         ← Name, email, state/city, halal
      Step2Photos.tsx               ← Logo, banner, gallery upload
      Step3Profile.tsx              ← Description (EN/ZH/MS) + hours
      Step4Review.tsx               ← Summary + submit
      SuccessScreen.tsx
    layout/
      Topbar.tsx                    ← Logo + 3-lang switcher + login/bell
      SessionWrapper.tsx            ← NextAuth SessionProvider wrapper
    ui/
      StepSidebar.tsx               ← Step indicator (desktop + mobile slide-in)
  lib/
    authOptions.ts                  ← Shared NextAuth config
    auth.ts                         ← getMerchantSession, requireMerchantSession
    prisma.ts                       ← Prisma client singleton
    geocoding.ts                    ← Google Geocoding API helper
    countryConfig.ts                ← MY/SG config (currency, states, cities)
    validations.ts                  ← Zod schemas
    i18n/
      en.ts / zh.ts / ms.ts        ← Translation strings
      translations.ts               ← Re-exports all 3
      useLang.tsx                   ← Language context + hook
  middleware.ts                     ← Protects /merchant/dashboard routes
  types/index.ts                    ← Shared types, HALAL_LABELS, TIER_CONFIG
```

### Key Files
- `.env` — DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, GOOGLE_GEOCODING_KEY
- `prisma/schema.prisma` — Full Prisma schema
- `prisma/migration_v4.sql` — Latest migration (run all v1-v4 on fresh DB)

### DB Setup (fresh install)
```bash
# Create DB
psql -U postgres -c "CREATE DATABASE jiozone;"

# Run migrations in order
psql -U postgres -d jiozone -f prisma/schema.sql
psql -U postgres -d jiozone -f prisma/migration_v2.sql
psql -U postgres -d jiozone -f prisma/migration_v3.sql
psql -U postgres -d jiozone -f prisma/migration_v4.sql

# Generate Prisma client
npm run db:generate
```

---

## 5. Current Status

### ✅ Done
- Merchant registration (4-step: info, photos, profile, review)
- Email uniqueness check (real-time onBlur)
- Address geocoding (Google API, auto-fills state/city)
- Photo upload with Sharp resize (Logo 400×400, Banner 1200×400, Gallery 1200×900 → WebP)
- 3-language i18n (EN/中文/BM) — separate files
- Merchant login (NextAuth JWT)
- Basic dashboard (overview, credit balance, store info)
- Route protection (middleware)
- Mobile-responsive (slide-in sidebar)
- Tri-color topbar gradient (green/amber/blue)
- Favicon from logo

### ⬜ Next Steps (Priority Order)
1. **Forgot password** — Gmail + Nodemailer (need Gmail App Password)
2. **Email verification** — Send verify link on register
3. **Dashboard: Credit & payout** — Top-up, transaction history
4. **Dashboard: Customer list** — MerchantCustomer records
5. **Scan QR flow** — Check-in + coupon confirmation
6. **Public store page** — Buyer-facing page
7. **Buyer registration** — Google/FB OAuth
8. **Coupon generation** — Auto-generate on link click
9. **Referral tracking** — Commission calculation

### ⬜ Phase 2
- MerchantGroup (same company, multiple merchants)
- VIP tier management in dashboard
- Merchant sends VIP coupons
- Product/menu management
- Coupon transfer (gift)

### ⬜ Phase 3
- Coupon marketplace (sell)
- Platform wallet
- Advanced analytics
- Social posts / follow

---

## 6. Known Issues / Notes
- Prisma Decimal fields must be converted to Number() before passing to Client Components
- Date fields must be converted to .toISOString() before passing to Client Components
- Always stop `npm run dev` before running `npm run db:generate`
- Table names are PascalCase (e.g., "Merchant", "User") — SQL must use quotes
- `.env` file (not `.env.local`) for Prisma to read DATABASE_URL