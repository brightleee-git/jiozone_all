# jio.zone — Merchant Dashboard Architecture
> **Last Updated:** May 2026  
> **Multi-language:** See `multi_language.md`

---

## 1. 目录结构

```
src/
├── app/
│   └── merchant/
│       ├── login/
│       │   └── page.tsx               ← 登录页（Client Component）
│       └── dashboard/
│           ├── layout.tsx             ← Server Component — DB query + LangProvider + DashboardShell
│           ├── DashboardShell.tsx     ← Client Component — Header + Sidebar + children slot
│           ├── page.tsx               ← Overview（Server Component，fetch 自己的数据）
│           ├── OverviewClient.tsx     ← Overview UI（Client Component）
│           ├── credit/
│           │   └── page.tsx
│           ├── scan/
│           │   └── page.tsx
│           ├── reports/
│           │   └── page.tsx
│           └── settings/
│               └── page.tsx
└── lib/
    └── i18n/
        ├── en.ts
        ├── zh.ts
        ├── ms.ts
        ├── translations.ts
        └── useLang.tsx
```

---

## 2. 数据流架构

```
layout.tsx (Server)
│
│  1. 验证 session → 无则 redirect /merchant/login
│  2. prisma.merchant.findUnique (只取 shell 需要的字段)
│  3. 包裹 LangProvider (initialLang = merchant.preferredLang)
│  4. 传 ShellMerchant props 给 DashboardShell
│
└── DashboardShell.tsx (Client)
    │
    │  Header + Sidebar (所有子页面共用)
    │  语言切换 → setLang() + PATCH /api/merchants/lang
    │  Sidebar active 状态 → usePathname()
    │
    └── {children}  ← Next.js 自动注入对应路由的 page.tsx
        │
        ├── /merchant/dashboard          → page.tsx (Server) → OverviewClient (Client)
        ├── /merchant/dashboard/credit   → credit/page.tsx
        ├── /merchant/dashboard/scan     → scan/page.tsx
        ├── /merchant/dashboard/reports  → reports/page.tsx
        └── /merchant/dashboard/settings → settings/page.tsx
```

---

## 3. 各文件职责

### `layout.tsx` — Server Component
- 唯一做 session 验证的地方（子页面不需要重复验证）
- 只 fetch sidebar/header 需要的最小数据集（`ShellMerchant`）
- 包裹 `LangProvider`，传入从 DB 读出的 `preferredLang`（语言优先级见 `multi_language.md`）
- **子页面各自负责 fetch 自己需要的数据**，layout 不传业务数据给子页面

```tsx
// layout.tsx 传给 DashboardShell 的数据（ShellMerchant）
{
  merchantId:    string   // 用于 API 调用
  storeName:     string   // Sidebar store card
  status:        string   // PENDING | ACTIVE | SUSPENDED | REJECTED
  creditBalance: number   // 低信用警告判断
  lowCreditAlert: number  // 警告阈值
  logoUrl:       string | null  // Sidebar store card logo
}
```

### `DashboardShell.tsx` — Client Component
- **Header**：logo、语言切换、notification bell
- **Sidebar**：store card、nav links、logout
- **Mobile**：hamburger + overlay sidebar
- 语言切换调用 `PATCH /api/merchants/lang` 同步到 DB
- Sidebar active 状态用 `usePathname()` 判断，不用 useState
- `children` slot 渲染子页面内容

```tsx
// 使用方式（layout.tsx 内）
<DashboardShell merchant={shellMerchant}>
  {children}
</DashboardShell>
```

### `page.tsx` (Overview) — Server Component
- 独立 fetch overview 需要的数据（halalStatus, address, descriptionEn 等）
- 转换 Decimal → number，Date → string 后传给 `OverviewClient`
- **不依赖 layout 传来的数据**，自己负责自己

### `OverviewClient.tsx` — Client Component
- 纯 UI，props 驱动
- 用 `useLang()` 读翻译文字
- 无副作用，无 API 调用

### 子页面 (`credit/`, `scan/`, `reports/`, `settings/`)
- 各自独立的 Server Component + Client Component 组合
- 只 fetch 本页面需要的数据
- 不需要 import Header 或 Sidebar（layout 自动提供）

---

## 4. 路由与 Sidebar active 状态

```tsx
const navItems = [
  { href: '/merchant/dashboard',          label: t.overview       },
  { href: '/merchant/dashboard/credit',   label: t.creditAndPayout },
  { href: '/merchant/dashboard/scan',     label: t.scanQr          },
  { href: '/merchant/dashboard/reports',  label: t.reports         },
  { href: '/merchant/dashboard/settings', label: t.storeSettings   },
]

// Active 判断逻辑
const isActive =
  item.href === '/merchant/dashboard'
    ? pathname === '/merchant/dashboard'          // Overview：精确匹配
    : pathname.startsWith(item.href)              // 其他：前缀匹配（支持子路由）
```

Overview 用精确匹配，避免所有页面都 highlight Overview。

---

## 5. 语言系统

> 详细实现见 `multi_language.md`

**在 Dashboard 的应用：**

- `layout.tsx` 从 DB 读 `merchant.preferredLang` → 传给 `LangProvider` 作为 `initialLang`
- `DashboardShell.tsx` 语言切换时：
  1. `setLang(key)` — 立即更新 UI
  2. `PATCH /api/merchants/lang` — 同步到 DB
- 所有子页面通过 `useLang()` 读翻译，**不需要额外配置**

```tsx
// 任意子页面 Client Component 内
const { t } = useLang()
<h1>{t.overview}</h1>
```

---

## 6. 低信用警告

两处显示，都由 `DashboardShell` 控制：

| 位置 | 样式 | 行为 |
|---|---|---|
| Sidebar（store card 下方） | 小橙色 banner | 点击跳转 `/merchant/dashboard/credit` |
| 内容区顶部 | 全宽橙色 banner | 点击跳转 `/merchant/dashboard/credit` |

判断条件：`merchant.creditBalance < merchant.lowCreditAlert`  
数据来源：`layout.tsx` 的 DB query（`ShellMerchant`）

---

## 7. 新增子页面步骤

以新增 `items/`（菜单管理）为例：

**1. 创建文件**
```
dashboard/items/
├── page.tsx        ← Server Component（fetch 数据）
└── ItemsClient.tsx ← Client Component（UI）
```

**2. page.tsx 模板**
```tsx
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import ItemsClient from './ItemsClient'

export default async function ItemsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')

  const merchantId = (session.user as any).merchantId

  // fetch 本页需要的数据
  const items = await prisma.menuItem.findMany({
    where: { merchantId },
  })

  return <ItemsClient items={items} />
}
```

**3. 加进 Sidebar navItems（DashboardShell.tsx）**
```tsx
{ href: '/merchant/dashboard/items', label: t.menuItems, icon: UtensilsCrossed },
```

**4. 加翻译 key（en.ts / zh.ts / ms.ts）**
```ts
menuItems: 'Menu & items',   // en
menuItems: '菜单管理',        // zh
menuItems: 'Menu & item',    // ms
```

Header 和 Sidebar 自动出现，无需额外配置。

---

## 8. 注意事项

| 事项 | 说明 |
|---|---|
| Decimal → number | Prisma Decimal 字段传给 Client Component 前必须 `Number()` 转换 |
| Date → string | Date 字段传给 Client Component 前必须 `.toISOString()` |
| Session 验证 | `layout.tsx` 已验证，子页面 page.tsx 仍需自己验证（防止直接 fetch） |
| `DashboardClient.tsx` | 已废弃，由 `DashboardShell.tsx` + `OverviewClient.tsx` 取代，可删除 |
| Lang 同步 | 切换语言调用 `PATCH /api/merchants/lang`，需要 merchant session |
