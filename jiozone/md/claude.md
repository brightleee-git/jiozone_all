# jio.zone — Project Context v2 (May 2026)
# 上一个 session 总结，下一个 session 直接用

---

## 1. 项目简介
社交电商 + CRM 平台，服务本地商家（F&B & Retail）
目标区域：Mount Austin & Austin Crest, Johor Bahru, Malaysia
当前阶段：Phase 1 开发中
GitHub: https://github.com/mlsji/jiozone (Private)
本地路径: C:\laragon\www\jiozone

---

## 2. Tech Stack
| Layer | Technology |
|---|---|
| Framework | Next.js 15.3 (App Router, TypeScript) |
| Styling | TailwindCSS 3 + Plus Jakarta Sans |
| Database | PostgreSQL (Laragon 本地, port 5432) |
| ORM | Prisma 6 |
| Auth (Merchant) | NextAuth.js 4 (JWT, credentials provider) |
| Auth (Admin) | 独立 Cookie-based (HMAC signed, adminAuth.ts) |
| Validation | Zod + React Hook Form |
| Image | Sharp (resize + WebP) |
| Geocoding | Google Geocoding API |
| i18n | 自定义 (en.ts / zh.ts / ms.ts) |
| Icons | Lucide React |
| DnD | @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities |
| Email | Nodemailer (SMTP: whm3020.newipdns.com:465) |

---

## 3. 完整 File Structure

```
jiozone/
├── prisma/
│   ├── schema.prisma              ← 唯一 source of truth
│   ├── seed.ts                    ← subscription_plans seed
│   ├── migration_v8_preferred_lang.sql
│   └── migration_v9_lookups.sql   ← lookups table (lang-based)
│
├── public/
│   ├── jio.png                    ← Logo
│   └── uploads/
│       └── merchants/
│           └── {merchantId}/
│               ├── logo/
│               ├── banner/
│               ├── gallery/
│               └── receipts/      ← 充值收据 (待实现)
│
└── src/
    ├── app/
    │   ├── layout.tsx             ← Root layout (SessionWrapper + LangProvider)
    │   ├── page.tsx               ← Redirect to /merchant/register
    │   ├── globals.css            ← Tailwind + merchant light + admin dark classes
    │   │
    │   ├── merchant/
    │   │   ├── register/page.tsx  ← 2步注册 (Step1 + Review) ← 刚改完
    │   │   ├── login/page.tsx
    │   │   └── dashboard/
    │   │       ├── page.tsx       ← Server component (读 preferredLang from DB)
    │   │       └── DashboardClient.tsx ← Client component
    │   │
    │   ├── admin/
    │   │   ├── login/page.tsx
    │   │   ├── dashboard/
    │   │   │   ├── page.tsx
    │   │   │   ├── MerchantTable.tsx
    │   │   │   └── SignOutButton.tsx
    │   │   └── lookups/
    │   │       ├── page.tsx       ← Server component
    │   │       └── LookupsTable.tsx ← Excel-like, drag & drop ✅
    │   │
    │   └── api/
    │       ├── auth/[...nextauth]/route.ts
    │       ├── geocode/route.ts
    │       ├── upload/route.ts    ← 已改: merchants/{id}/{type}/ 结构
    │       ├── lookups/route.ts   ← GET ?type=&lang=&parent=&country=
    │       ├── merchants/
    │       │   ├── register/route.ts  ← 已简化: 无 photos/step3
    │       │   ├── check-email/route.ts
    │       │   └── lang/route.ts      ← PATCH preferred_lang
    │       └── admin/
    │           ├── login/route.ts     ← Cookie-based auth
    │           ├── merchants/route.ts ← GET list + PATCH status + email
    │           ├── lookups/route.ts   ← GET/PATCH/POST/DELETE
    │           └── topups/route.ts    ← ⬜ 待实现
    │
    ├── components/
    │   ├── forms/
    │   │   ├── Step1BusinessInfo.tsx  ← 已简化: 无 storeNameZh/Ms，加 payout
    │   │   ├── Step2Review.tsx        ← 新建 (原 Step4Review)
    │   │   ├── SuccessScreen.tsx      ← 已更新
    │   │   ├── Step2Photos.tsx        ← ⚠️ 注册流程不再使用，保留给 dashboard
    │   │   └── Step3Profile.tsx       ← ⚠️ 注册流程不再使用，保留给 dashboard
    │   ├── layout/
    │   │   ├── Topbar.tsx
    │   │   └── SessionWrapper.tsx
    │   └── ui/
    │       └── StepSidebar.tsx    ← 已改: 2步 (businessInfo + review)
    │
    ├── lib/
    │   ├── authOptions.ts         ← Merchant NextAuth (credentials)
    │   ├── adminAuth.ts           ← Admin cookie session (HMAC)
    │   ├── auth.ts                ← getMerchantSession / requireMerchantSession
    │   ├── prisma.ts              ← Prisma client singleton
    │   ├── geocoding.ts           ← Google Geocoding API
    │   ├── countryConfig.ts       ← MY/SG config (currency, states, cities)
    │   ├── validations.ts         ← Zod schemas ← 已简化 step1Schema
    │   ├── mailer.ts              ← Nodemailer (SMTP whm3020.newipdns.com)
    │   └── i18n/
    │       ├── en.ts / zh.ts / ms.ts ← 3语翻译
    │       ├── translations.ts
    │       └── useLang.tsx        ← LangProvider (initialLang + merchantId props)
    │
    ├── middleware.ts              ← (应改名为 proxy.ts, Next.js 16)
    └── types/index.ts             ← HALAL_LABELS, TIER_CONFIG
```

---

## 4. Database Schema 关键点

### 所有表（Prisma model names）
Admin, SubscriptionPlan, MerchantSubscription, Merchant,
MerchantStatusLog, MerchantPhoto, DiscountRule, MerchantVipTier,
MerchantCustomer, MenuCategory, MenuItem, User, Coupon,
CouponTransfer, Purchase, CreditTopup, CreditTransaction,
Notification, **Lookup** (新加)

### Merchant 重要字段
- `status`: PENDING | ACTIVE | SUSPENDED | REJECTED
- `preferredLang`: 'en' | 'zh' | 'ms' (DEFAULT 'en')
- `country`: DEFAULT 'MY'
- `currentPlanId`: FK → SubscriptionPlan
- `planExpiresAt`: 订阅到期日

### Lookup 表 (lookups)
```
id, type, code, parent_code, country, lang, name, sort_order, is_active
UNIQUE(type, code, country, lang)
```
Types: MERCHANT_CATEGORY | SUB_CATEGORY | STATE | CITY

### Subscription Plans (已 seed)
| code | days | price | features |
|---|---|---|---|
| FREE_TRIAL | 60 | RM0 | Check-in only |
| STANDARD | 365 | RM1000 | Full access |

### Admin 账号
- email: brightleee@gmail.com
- role: SUPERADMIN

---

## 5. Language / i18n 架构

### 设计
- 3语：EN / 中文(zh) / BM(ms)
- UI 语言：localStorage + 如果登录则同步到 DB (merchants.preferred_lang)
- Email 语言：用 merchant.preferredLang
- Admin console：英文 only

### LangProvider 用法
```tsx
// layout.tsx (全局 fallback, 无 merchantId)
<LangProvider>{children}</LangProvider>

// dashboard/page.tsx (登录后, 从 DB 读语言)
<LangProvider initialLang={merchant.preferredLang} merchantId={merchantId}>
  <DashboardClient ... />
</LangProvider>
```

### Lookup API (语言敏感)
```
GET /api/lookups?type=SUB_CATEGORY&parent=fnb&lang=zh&country=MY
→ [{ code: 'restaurant_cafe', name: '餐厅 / 咖啡厅', parentCode: 'fnb' }]
```

---

## 6. Admin Console

### 路由
- `/admin/login` — Cookie-based login
- `/admin/dashboard` — Merchant 管理 (approve/reject/suspend)
- `/admin/lookups` — Lookup table 管理 (Excel-like + drag & drop)

### Auth 机制
- 独立于 NextAuth，用 HMAC signed cookie (`admin_token`)
- `adminAuth.ts`: signAdminToken / verifyAdminToken / requireAdminSession
- Middleware (proxy.ts) 做路由保护，Edge Runtime 兼容

### Merchant 状态变更
- Approve → status=ACTIVE + assign FREE_TRIAL subscription + 发 email
- Reject → status=REJECTED + 发 email (含 reason)
- Email 语言用 merchant.preferredLang

---

## 7. Email 系统

### SMTP 设定
```
SMTP_HOST=whm3020.newipdns.com
SMTP_PORT=465
SMTP_USER=noreply@jio.zone
SMTP_PASS=***
SMTP_FROM="jio.zone <noreply@jio.zone>"
```

### 已有 email templates
- `src/lib/emails/merchantApproved.ts` — 3语 approve email
- `src/lib/emails/merchantRejected.ts` — 3语 reject email (含 reason)

### DNS 设定 (GoDaddy)
- MX: mail.on9gamer.com (Priority 10)
- SPF: v=spf1 include:on9gamer.com ~all
- DKIM: default._domainkey (已设)

---

## 8. Upload 架构

### 路径结构
```
public/uploads/merchants/{merchantId}/{type}/{timestamp}-{random}.webp
type: logo | banner | gallery | receipt
```

### Upload API
```
POST /api/upload
FormData: photos (File[]), type (string)
Headers: 需要 merchant session (读 merchantId)
Returns: { urls: string[] }
```

### Sharp resize config
| type | size | quality |
|---|---|---|
| logo | 400×400 cover | 90 |
| banner | 1200×400 cover | 85 |
| gallery | 1200×900 inside | 85 |
| receipt | 1600×2000 inside | 88 |

---

## 9. 当前进度

### ✅ 完成
- Merchant 注册 (2步: 基本信息 + review) ← 刚简化
- Email 唯一性检查
- 地址 geocoding (Google API)
- Merchant 登录 (NextAuth JWT)
- Dashboard (overview, tabs)
- 3语 i18n (EN/中文/BM)
- 语言切换同步到 DB
- Route protection (middleware)
- Admin login (cookie-based)
- Admin merchant 管理 (approve/reject/suspend + email)
- Admin lookups 管理 (Excel-like + drag & drop + 3语)
- Subscription plans (FREE_TRIAL 60d / STANDARD 365d)
- Upload route (merchants/{id}/{type}/ 结构)
- Prisma schema 完整版
- Lookups table + seed data (en+ms, zh 在 DBeaver 手动加)

### ⬜ 下一步 (Priority Order)
1. **Register form: category/subcategory 改从 lookups DB 读** ← 刚讨论完
   - State/City 也从 lookups 读 (现在还是 countryConfig hardcode)
   - Step1BusinessInfo.tsx 加 useEffect fetch /api/lookups
2. **Credit topup 系统**
   - merchant_topups 表加字段 (status/receipt_url/approved_by等)
   - Merchant dashboard 信用&提款 tab
   - Admin topups 审核页面
   - Upload receipt
3. **Dashboard Store Settings**
   - 上传 logo/banner/gallery
   - 填 description (3语) + business hours
   - 公开店铺页预览
4. **Public store page** (/store/{merchantId})
5. **Forgot password** (Nodemailer 已配好)
6. **Scan QR flow**
7. **Buyer registration** (Google/FB OAuth)

---

## 10. 重要 Coding Rules

1. **Decimal 字段** 传给 Client Component → `Number()` 转换
2. **Date 字段** 传给 Client Component → `.toISOString()`
3. **DB** 开发阶段用 `npx prisma db push`，不用 migrate
4. **停掉 dev server** 再跑 `npx prisma generate`
5. **`.env`** 不是 `.env.local` (Prisma 需要读 DATABASE_URL)
6. **middleware.ts** 应改名 `proxy.ts` (Next.js 16 convention)
7. **Admin route** 路径可以改成非 `/admin/` 提高安全性
8. **Table 名** PascalCase，SQL 要加引号，Prisma 自动处理
9. **Upload** 需要 merchant session，API 从 session 读 merchantId

---

## 11. 环境变量 (.env)
```
DATABASE_URL=postgresql://postgres:***@localhost:5432/jiozone
NEXTAUTH_SECRET=***
NEXTAUTH_URL=http://localhost:3000
GOOGLE_GEOCODING_KEY=***
SMTP_HOST=whm3020.newipdns.com
SMTP_PORT=465
SMTP_USER=noreply@jio.zone
SMTP_PASS=***
SMTP_FROM="jio.zone <noreply@jio.zone>"
```

---

## 12. DB Setup (fresh install)
```bash
psql -U postgres -c "CREATE DATABASE jiozone;"
npx prisma db push
npx prisma generate
npx prisma db seed
# 然后在 DBeaver 跑 migration_v9_lookups.sql (en+ms数据)
# 中文数据在 DBeaver 手动 INSERT
```

---

## 13. Known Issues / Notes
- middleware.ts → 应改名 proxy.ts (Next.js 16 warning)
- Lookups 中文数据要在 DBeaver 手动 INSERT (psql encoding 问题)
- merchant register 的 category/subCategory/state/city 还是 hardcode，待改成从 lookups DB 读
- CreditTopup 表需要加 status/receipt_url/approved_by 等字段 (migration 待写)
- Merchant rejected 后仍可 login (待处理: dashboard 显示 rejected 状态提示)
