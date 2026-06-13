# jio.zone — Store Page Architecture
> Last Updated: May 2026

---

## 1. 概述

每个商家有一个公开的 store page，任何人无需登录即可访问。
URL 格式：`jio.zone/[slug]`（最短路径，无前缀）

---

## 2. URL & Slug

### 格式
```
jio.zone/madhen
jio.zone/aunty-lim-nasi-lemak
```

### Slug 规则
- 注册时自动从 `storeName` 生成（`src/lib/slug.ts`）
- 冲突自动加后缀：`madhen-2`, `madhen-3`
- 旧商家（迁移前）slug = merchantId（UUID）
- 可在 dashboard settings 修改（Phase 2）

### Reserved slugs（不能用作商家 slug）
```
merchant, admin, api, store, s, about, login, register,
reset-password, dashboard, privacy, terms, help, support,
contact, jio, jiozone, app, scan, checkin
```

### 生成逻辑
```ts
// src/lib/slug.ts
toSlug("Madhen Café & Co.") → "madhen-cafe-co"
generateUniqueSlug(storeName) → 检查 DB，冲突加 -2, -3...
```

---

## 3. 文件结构

```
src/
├── lib/
│   └── slug.ts                    ← slug 生成工具
└── app/
    └── [slug]/
        ├── page.tsx               ← Server Component（fetch + session check）
        ├── StorePageClient.tsx    ← Client Component（UI）
        └── not-found.tsx          ← 404 页（slug 不存在或非 ACTIVE）
```

---

## 4. 数据流

```
访客/Merchant 访问 jio.zone/madhen
        │
        ▼
[slug]/page.tsx (Server Component)
  → prisma.merchant.findUnique({ where: { slug } })
  → status !== 'ACTIVE' → notFound()
  → getServerSession() → 判断 isOwner
  → 分离 photos (logo / banner / gallery)
        │
        ▼
StorePageClient (Client Component)
  → isOwner=true → 显示 OwnerBanner（"You're viewing your store page"）
  → isOwner=false → 纯访客视图
```

---

## 5. 当前显示内容

| Section | 状态 | 说明 |
|---|---|---|
| Banner 图 | ✅ | 1200×400 WebP，无图显示灰色占位 |
| Logo + 店名 | ✅ | 64×64，店名跟访客语言（EN/ZH/MS） |
| Halal badge | ✅ | HALAL_MALAY_OWNER=绿 / HALAL_NON_MALAY_OWNER=teal / NOT_HALAL=灰 |
| 地址 + 城市/州 | ✅ | |
| 营业时间 | ✅ | `whitespace-pre-line`，支持多行 |
| 联系电话 | ✅ | |
| 描述 | ✅ | 跟访客语言，fallback EN |
| Gallery | ✅ | 最多显示 6 张，3列 grid |
| WhatsApp 按钮 | ✅ | 优先用 whatsappNumber，fallback contactNumber |
| Share 按钮 | ✅ | Web Share API，fallback clipboard copy |
| NFC Check-in | 🔲 占位 | Phase 2 接入 |
| Promotions | 🔲 占位 | Phase 2 |
| Menu & Products | 🔲 占位 | Phase 2 |
| Reviews | 🔲 占位 | Phase 3 |
| Customer Wall | 🔲 占位 | Phase 3 |

---

## 6. isOwner 逻辑

```ts
// [slug]/page.tsx
const session     = await getServerSession(authOptions)
const sessionUser = session?.user as { merchantId?: string } | undefined
const isOwner     = sessionUser?.merchantId === merchant.id
```

- `isOwner=true` → 页面底部显示浮动 banner + "Edit →" 链接到 dashboard settings
- 以后 inline editing 就在这个基础上扩展

---

## 7. Middleware

Store page 完全公开，不在 middleware matcher 里：

```ts
// src/middleware.ts
export const config = {
  matcher: [
    '/merchant/dashboard/:path*',
    '/admin/dashboard/:path*',
    // [slug] 不在这里 → 完全公开
  ],
}
```

---

## 8. 语言处理

- 语言跟访客的 `localStorage['jiozone_lang']`（Root LangProvider）
- 店名、描述按语言 fallback：`zh → ms → en`
- 未来可加 `?lang=zh` URL param 支持（分享链接指定语言）

---

## 9. SEO / OG Meta

```ts
// generateMetadata() in [slug]/page.tsx
title:       "Madhen | jio.zone"
description: merchant.descriptionEn
og:image:    banner photo url
```

---

## 10. 404 处理

两种情况显示 not-found：
1. slug 不存在
2. merchant `status !== 'ACTIVE'`（PENDING / SUSPENDED / REJECTED）

---

## 11. Phase 2 扩展计划

- **Inline editing** — `isOwner=true` 时各 section 显示 ✏️ 按钮，点击 → modal 或 inline input
- **Slug 自定义** — Dashboard Settings 里 merchant 可改 slug（改后旧 slug redirect）
- **NFC Check-in** — 客户到店点 NFC tag → `POST /api/checkin { merchantId, nfcTagId }` → merchant dashboard popup → 输入金额 → 核销
- **Promotions section** — 显示 active coupons
- **Menu section** — 显示 MenuCategory + MenuItem

## 12. Phase 3 扩展计划

- **Reviews** — 客户评价（star rating + 文字）
- **Customer Wall** — 客户留言 + 商家置顶留言
- **Social share** — 分享链接自动带 referral code → coupon 生成
