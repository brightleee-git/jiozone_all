# jio.zone — Project Context v12 (May 2026)
# 开新 session 直接用这个文件
# 折扣系统完整设计 → 详见 discount_system.md

---

## 1. 项目简介

社交电商 + CRM 平台，服务本地商家（F&B & Retail）
目标区域：Mount Austin & Austin Crest, Johor Bahru, Malaysia
当前阶段：Phase 1 开发中
GitHub: https://github.com/mlsji/jiozone (Private)
本地路径: `C:\laragon\www\jiozone`

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15.3 (App Router, TypeScript) |
| Styling | TailwindCSS 3 + Plus Jakarta Sans |
| Database | PostgreSQL (Supabase, Singapore region) |
| ORM | Prisma 6.19.3 |
| Auth (Merchant) | NextAuth.js 4 (JWT, `merchant-credentials`) |
| Auth (Admin) | NextAuth.js 4 (JWT, `admin-credentials`) |
| Auth (User) | NextAuth.js 4 (JWT, `user-credentials`) |
| Validation | Zod + React Hook Form + `apiHelper.ts` |
| Image | Sharp → Cloudflare R2 → cdn.jio.zone |
| Geocoding | Google Geocoding API |
| i18n | 自定义 (en.ts / zh.ts / ms.ts) |
| Icons | Lucide React |
| DnD | @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities |
| Email | Nodemailer (SMTP: whm3020.newipdns.com:465) |
| Animation | framer-motion (page transitions) + CSS transitions |
| QR Code | qrcode + @types/qrcode |

---

## 3. Auth Roles

| Role | Provider | Session fields | Login page |
|---|---|---|---|
| Merchant | `merchant-credentials` | `merchantUserId`, `merchantId`, `merchantRole`, `role='MERCHANT'` | `/merchant/login` |
| Admin | `admin-credentials` | `adminId`, `role='ADMIN'/'SUPERADMIN'` | `/admin/login` |
| User | `user-credentials` | `userId`, `userTier`, `role='USER'` | `/user/login` |

同一浏览器只能同时登录一个 role。开发测试用三个不同浏览器。

**MerchantUser 权限矩阵：**

| 功能 | OWNER | MANAGER | CASHIER |
|---|---|---|---|
| Confirm sales | ✅ | ✅ | ✅ |
| 看报表 | ✅ | ✅ | ❌ |
| 改折扣/周历/VIP/设定 | ✅ | ❌ | ❌ |
| 管理员工账号 | ✅ | ❌ | ❌ |
| Credit topup | ✅ | ❌ | ❌ |
| Account (改自己密码/名字) | ✅ | ✅ | ✅ |

**Multi-store login:** 同一 email 在多家店 → 登录后显示选店页面。

---

## 4. File Structure

```
jiozone/
├── prisma/
│   └── schema.prisma                        ← v12
│
└── src/
    ├── middleware.ts                         ← role-based route protection
    ├── lib/
    │   ├── apiHelper.ts                      ← requireMerchantAuth(role?) + handleIdempotency()
    │   ├── authOptions.ts                    ← 3 providers: merchant/admin/user
    │   ├── auth.ts                           ← requireMerchantSession(minRole?)
    │   ├── adminAuth.ts                      ← requireAdminSession()
    │   ├── userAuth.ts                       ← requireUserSession()
    │   ├── prisma.ts
    │   ├── discount.ts                       ← resolveDiscount() + calculateAmounts()
    │   ├── scheduleTemplates.ts              ← 4 schedule templates
    │   ├── geocoding.ts
    │   ├── countryConfig.ts
    │   ├── validations.ts
    │   ├── mailer.ts
    │   ├── slug.ts
    │   ├── r2.ts
    │   └── i18n/
    │       ├── en.ts / zh.ts / ms.ts
    │       ├── translations.ts
    │       └── useLang.tsx
    │
    ├── app/
    │   ├── pay/[merchantRef]/               ← User check-in / scan
    │   ├── u/[userId]/                      ← User profile + QR
    │   ├── u/me/
    │   ├── user/register/ + login/
    │   ├── [slug]/                          ← Public store page
    │   │
    │   ├── merchant/
    │   │   ├── register/page.tsx
    │   │   ├── login/page.tsx               ← multi-store selector
    │   │   ├── reset-password/
    │   │   └── dashboard/
    │   │       ├── layout.tsx               ← auth check + shell data
    │   │       ├── DashboardShell.tsx       ← role-based nav
    │   │       ├── page.tsx + OverviewClient.tsx
    │   │       ├── account/                 ← NEW v12
    │   │       │   ├── page.tsx
    │   │       │   └── AccountClient.tsx    ← profile + password + staff mgmt
    │   │       ├── credit/
    │   │       ├── scan/
    │   │       ├── reports/
    │   │       ├── settings/
    │   │       ├── schedule/
    │   │       ├── vip/
    │   │       └── coupon/
    │   │
    │   ├── admin/
    │   │   ├── login/
    │   │   └── dashboard/
    │   │       ├── layout.tsx + AdminShell.tsx
    │   │       ├── page.tsx
    │   │       ├── merchants/
    │   │       ├── lookups/
    │   │       ├── topups/
    │   │       └── defaults/
    │   │
    │   └── api/
    │       ├── auth/[...nextauth]/
    │       ├── geocode/
    │       ├── upload/
    │       ├── lookups/
    │       ├── pay/
    │       ├── user/
    │       ├── merchants/                   ← public: register, check-email, forgot-password
    │       │   ├── register/route.ts        ← creates Merchant + MerchantUser(OWNER) atomically
    │       │   ├── stores-by-email/route.ts ← multi-store login selector
    │       │   ├── check-email/
    │       │   ├── forgot-password/
    │       │   ├── lang/
    │       │   ├── photos/
    │       │   ├── settings/
    │       │   ├── topup/
    │       │   └── dashboard/
    │       │       ├── schedule/route.ts
    │       │       ├── vip/route.ts
    │       │       └── coupon/route.ts
    │       ├── merchant/                    ← authenticated merchant API
    │       │   ├── account/
    │       │   │   ├── profile/route.ts     ← PATCH name
    │       │   │   └── password/route.ts    ← PATCH password
    │       │   ├── staff/
    │       │   │   ├── route.ts             ← GET list, POST add (OWNER only)
    │       │   │   └── [id]/route.ts        ← PATCH role/isActive (OWNER only)
    │       │   └── confirm/                 ← scan confirm
    │       │       ├── history/
    │       │       ├── pending/
    │       │       └── reject/
    │       └── admin/
    │           ├── login/
    │           ├── merchants/
    │           ├── lookups/
    │           ├── topups/
    │           └── defaults/route.ts
    │
    └── components/
        ├── forms/
        │   ├── Step1BusinessInfo.tsx
        │   ├── Step2Review.tsx
        │   └── SuccessScreen.tsx
        ├── layout/
        │   ├── Topbar.tsx
        │   ├── SessionWrapper.tsx
        │   ├── SplashScreen.tsx
        │   └── PageTransition.tsx
        └── ui/
            ├── BottomSheet.tsx
            ├── StepSidebar.tsx
            ├── ImageLightbox.tsx
            ├── Collapsible.tsx
            └── LikeButton.tsx
```

---

## 5. 环境变量 (.env)

```
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_GEOCODING_KEY="..."
SMTP_HOST="whm3020.newipdns.com"
SMTP_PORT="465"
SMTP_USER="noreply@jio.zone"
SMTP_PASS="..."
SMTP_FROM="jio.zone <noreply@jio.zone>"
NEXT_PUBLIC_BANK_NAME="Alliance Bank"
NEXT_PUBLIC_BANK_ACCOUNT="Face One Enterprise"
NEXT_PUBLIC_BANK_ACCT_NO="01185-0-01-302145-8"
NEXT_PUBLIC_COMPANY_NAME="Face One Enterprise"
NEXT_PUBLIC_COMPANY_REG="202203292092 (CA0357075-A)"
NEXT_PUBLIC_COMPANY_ADDRESS="40 Jalan Jaya Putra 5/64, 81100 Johor Bahru, Johor, Malaysia"
NEXT_PUBLIC_PLATFORM_NAME="jio.zone"
```

---

## 6. 页面路由

### Public
```
/[slug]                              ← Store page (Up to X% OFF display)
/pay/[merchantRef]                   ← User check-in + discount display
/u/[userId]                          ← User profile + QR code
/u/me                                ← Redirect → /u/[userId]
/user/register
/user/login
```

### Merchant Dashboard
```
/merchant/register
/merchant/login                      ← multi-store selector if email in multiple stores
/merchant/reset-password?token=xxx
/merchant/dashboard                  ← Overview (all roles)
/merchant/dashboard/account          ← Profile + Password + Staff Mgmt (OWNER sees staff) ← NEW v12
/merchant/dashboard/credit           ← OWNER only
/merchant/dashboard/scan             ← all roles
/merchant/dashboard/reports          ← OWNER + MANAGER
/merchant/dashboard/settings         ← OWNER only
/merchant/dashboard/schedule         ← OWNER only
/merchant/dashboard/vip              ← OWNER only
/merchant/dashboard/coupon           ← OWNER only
```

### Admin Dashboard
```
/admin/login
/admin/dashboard
/admin/dashboard/merchants
/admin/dashboard/topups
/admin/dashboard/lookups
/admin/dashboard/defaults
```

---

## 7. 当前进度

### ✅ 完成
- Merchant 注册/登录/忘记密码/重置密码
- Dashboard: Overview, Credit & Topup, Invoice, Store Settings
- Admin dashboard: Merchant 管理, Credit 审核, Lookups, Defaults
- Public store page `jio.zone/[slug]`
- Subscription plans (FREE_TRIAL / STANDARD)
- Photo upload → Cloudflare R2
- 3语 i18n + 语言切换同步 DB
- UX 动画系统
- User registration/login
- User profile page `/u/[userId]`
- Like/unlike merchant
- Scan flow（User → Merchant confirm → Purchase 记录）
- Discount system v8（场景/周历/折扣矩阵核心算法）
- 周历设定 UI / VIP Tier + 折扣矩阵设定 UI / Coupon 设定 UI
- Schedule templates (Early Bird/Regular/Night Market/24H)
- **Schema v10**: 快照字段 + promoEndsAt + coupon slot 系统
- **Schema v11**: MerchantUser 表 + EventLog 表
- **MerchantUser 登录系统** — merchant-credentials 查 merchant_users，session 带 merchantUserId + merchantRole
- **Multi-store login** — 同 email 多店时显示选店页面
- **Role-based nav** — DashboardShell 按 merchantRole 显示/隐藏 nav items
- **Account 页面** — 改名字、改密码、Staff 管理（OWNER）← NEW v12
- **Staff API** — 新增/改role/停用，EventLog 记录操作

### ⬜ 下一步 (Priority Order)
1. **Purchase.confirmedBy** — confirm API 写入 `merchantUserId`，追踪谁核销
2. **Merchant seed on registration** — 注册时从 Admin Defaults seed 周历/VIP/矩阵
3. **MerchantHoliday UI** — 商家设定突发休假
4. **Admin PH sync** — 从 Malaysia PH API 一键同步公共假期
5. **Coupon generation** — 分享链接自动生成，写入 `sharer_comm_pct` 快照
6. **Referral tracking** — Commission calculation，写入 Purchase 审计快照
7. **Coupon slot UI** — 领券确认弹窗
8. **Remove debug console.log** — authOptions.ts 里的 [merchant-auth] logs

### ⬜ Phase 2
- Store page inline editing
- NFC 接入真实 API (Capacitor)
- VIP 升级通知
- Coupon transfer (gift)
- MerchantGroup / 多分店管理
- Push notification (FCM)
- Limited-time promo UI（触发提示 + countdown）
- Staff 改密码后 force re-login

### ⬜ Phase 3
- Coupon marketplace
- Platform wallet
- Reviews + Customer Wall
- Advanced analytics

---

## 8. DB Schema 变更历史

折扣系统完整设计 → `discount_system.md`

| 版本 | 变更 |
|---|---|
| v8 | merchant_scenarios, merchant_schedule, merchant_discount_matrix, pending_scans, merchant_likes, Purchase 新字段 |
| v9 | ScenarioType 加 CLOSED，merchant_holidays 表，Lookup 加 DEFAULT_SCHEDULE/VIP/MATRIX/TEMPLATE/COUPON_SETTINGS |
| v10 | coupons 加 sharer_comm_pct + slot_disabled_until；merchant_schedule 加 promo_ends_at；purchases 加 3个审计快照；users 加 coupon_slots |
| v11 | 新增 merchant_users（OWNER/MANAGER/CASHIER）；新增 event_logs；现有 merchant seed 为 OWNER |
| v12 | purchases 加 confirmed_by（merchantUserId，追踪核销责任）← 待做 |

---

## 9. Coding Rules

1. **Prisma import** → `import { prisma } from '@/lib/prisma'`（named export）
2. **Decimal → number** 传给 Client Component 前 `Number()` 转换
3. **Date → string** 传给 Client Component 前 `.toISOString()`
4. **DB migration** → Supabase SQL Editor 手动跑 SQL，本地 `npx prisma generate`
5. **停掉 dev server** 再跑 `npx prisma generate`
6. **`.env`** 不是 `.env.local`
7. **Table 名** PascalCase，raw SQL 用双引号
8. **新 API route** → 跟 `security.md`，用 `apiHelper.ts`
9. **新 Merchant 子页面** → 跟 `merchant_dashboard_architecture.md`
10. **新翻译** → 三个语言文件同时加，key 命名不重复
11. **Login signIn()** → 必须指定 provider id（`'merchant-credentials'`）
12. **Admin auth** → `requireAdminSession()` from `@/lib/adminAuth.ts`
13. **User auth** → `getUserSession()` / `requireUserSession()` from `@/lib/userAuth.ts`
14. **Merchant auth (server)** → `requireMerchantSession(minRole?)` from `@/lib/auth.ts`
15. **Merchant auth (API)** → `requireMerchantAuth(minRole?)` from `@/lib/apiHelper.ts`
16. **Next.js 15 dynamic params** → `const { id } = await params`
17. **Invoice number** → `prisma.$queryRaw\`SELECT next_invoice_no()\``
18. **Email** → fire-and-forget，`try/catch` 包住
19. **Store page** → 只显示 `status === 'ACTIVE'`
20. **Slug** → `generateUniqueSlug()` from `src/lib/slug.ts`
21. **动画** → CSS transition (inline style)，不用 Tailwind animation class
22. **Sidebar 动画** → 始终在 DOM，CSS transition 驱动
23. **framer-motion** → 只用于 PageTransition
24. **折扣计算** → `src/lib/discount.ts` 的 `resolveDiscount()` + `calculateAmounts()`
25. **BottomSheet** → `src/components/ui/BottomSheet.tsx`，不另写 modal
26. **pending_scans** → 没有 purchase relation，confirm 后用 purchaseId 另查
27. **Schedule** → CLOSED 格子在 scan 时 reject，返回 "store is closed"
28. **Dashboard 页面风格** → `Collapsible` + fixed save bar + `rounded-xl border-gray-200` inputs
29. **颜色 token** → PEAK=#EF4444, NORMAL=#93C5FD, QUIET=#D1FAE5, CLOSED=gray
30. **Coupon 折扣** → 独立固定值，不跟 VIP 矩阵走；PEAK 时段 coupon 不生效
31. **快照原则** → Coupon 领取时锁定 discountPct + sharerCommPct；Purchase confirm 时写入 platformFeePct + merchantPackageCode + confirmedBy
32. **Coupon slot** → 领券前查 v_user_coupon_slots；过期未用 slot disable 30 天；Starter=2 .. Platinum=6
33. **限时促销** → merchant_schedule.promo_ends_at；只影响新领 coupon；已发 coupon 不受影响
34. **折扣系统** → 完整设计见 `discount_system.md`
35. **幂等性** → confirm API 捕获 P2002（scanCode unique violation），返回 409 已处理
36. **Credit 扣款** → atomic UPDATE WHERE credit_balance >= X，检查 affected rows，在 $transaction 内
37. **EventLog** → fire-and-forget，失败不影响主流程；payload 轻量只存关键字段
38. **Staff 不能 Delete** → 只能 Deactivate（保留历史 Purchase 关联）；没有 Purchase 记录的才可以 Delete（待实现）
39. **核销责任** → Purchase.confirmedBy = merchantUserId，confirm API 必须写入；报表可追踪每个 staff 的核销记录
40. **Register page session check** → 只在 `user.merchantUserId` 存在时才 redirect dashboard，防止 User/Admin session 误跳

---

## 10. 重要设计决定

- **无单品折扣** — 全单折扣，Phase 2 预购再做
- **CLOSED 加进 ScenarioType** — 周历直接标 CLOSED，不做独立营业时间表
- **MerchantHoliday** — 突发休假独立表，scan 时额外查当天日期
- **Schedule template** — 4个模板，Admin 可编辑，merchant 端 Load template
- **Platform fee** — 从 merchant subscription plan code 推导（PRO/PREMIUM=1%，其余=5%）
- **快照原则（v10）** — coupon.sharerCommPct 领取时锁定；purchase 三个审计字段 confirm 时实时取
- **Coupon slot 系统（v10）** — 稀缺资源设计；过期未用 disable 30 天；领券时透明告知
- **限时促销（v10）** — 系统检测 quietPct ≥ 40% 时提示；promoEndsAt 控制；已发 coupon 不受影响
- **Credit 归零不保护（v10）** — 让商家撞上才有 top up 动力；reject 信息归咎商家；allowNegative 给老客户
- **Store page 展示** — 永远显示 "Up to X% OFF"；进去才看当前时段实际折扣
- **MerchantUser（v11）** — 三个 role；多分店用 groupId；同 email 多店显示选店页面
- **EventLog（v11）** — append-only，无外键，可定期 export+delete
- **Staff 只停用不删除（v12）** — 保护 Purchase 历史关联；没有记录的才可删
- **核销责任追踪（v12）** — Purchase.confirmedBy 记录操作员 merchantUserId；离职员工历史记录保留
