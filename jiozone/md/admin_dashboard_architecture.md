# jio.zone — Admin Dashboard Architecture
> Last Updated: May 2026
> Mirrors merchant dashboard pattern for consistency

---

## 1. 目录结构

```
src/app/admin/
├── login/
│   └── page.tsx                    ← 登录页（独立，不在 dashboard/ 下）
│
└── dashboard/
    ├── layout.tsx                  ← Server Component — session验证 + AdminShell
    ├── AdminShell.tsx              ← Client Component — 深色 sidebar + header
    ├── page.tsx                    ← Overview（stats + pending alerts）
    │
    ├── merchants/
    │   ├── page.tsx                ← 商家管理页
    │   └── MerchantTable.tsx       ← Client Component（不动）
    │
    ├── lookups/
    │   ├── page.tsx                ← Lookup 管理页
    │   └── LookupsTable.tsx        ← Client Component（不动）
    │
    └── topups/
        ├── page.tsx                ← Credit 申请审核页
        └── TopupsTable.tsx         ← Client Component（不动）

    ← 以后新增：
    ├── subscriptions/
    ├── users/
    └── menu/                       ← Phase 2
```

---

## 2. 数据流架构

```
layout.tsx (Server Component)
│
│  1. requireAdminSession() → 失败则 redirect /admin/login
│  2. 传 { name, email, role } 给 AdminShell
│
└── AdminShell.tsx (Client Component)
    │
    │  深色 sidebar + header（所有子页面共用）
    │  Sidebar active 状态 → usePathname()
    │  Sign out → signOut({ callbackUrl: '/admin/login' })
    │
    └── {children}  ← Next.js 自动注入对应路由的 page.tsx
        │
        ├── /admin/dashboard            → page.tsx (Server) — Overview
        ├── /admin/dashboard/merchants  → merchants/page.tsx (Server)
        ├── /admin/dashboard/lookups    → lookups/page.tsx (Server)
        └── /admin/dashboard/topups     → topups/page.tsx (Server)
```

---

## 3. 各文件职责

### `layout.tsx` — Server Component
- 唯一做 session 验证的地方
- 子页面不需要重复调用 `requireAdminSession()`
- 只传 shell 需要的最小数据（name, email, role）给 AdminShell
- 子页面各自负责 fetch 自己的数据

### `AdminShell.tsx` — Client Component
- 深色主题（`bg-gray-950` / `bg-gray-900`）
- Sidebar：admin info card + nav links + sign out
- Header：logo + 当前页面标题 + admin name + role badge
- Mobile：hamburger + overlay sidebar
- Active 状态：`usePathname()` 判断，overview 精确匹配，其他 `startsWith`

### 子页面 `page.tsx` — Server Component
- 只 fetch 本页需要的数据
- **不需要** import header、sidebar、session check
- 传数据给对应的 Client Component（MerchantTable、LookupsTable、TopupsTable）

---

## 4. Sidebar nav items

```ts
const navItems = [
  { href: '/admin/dashboard',           label: 'Overview',  icon: LayoutDashboard },
  { href: '/admin/dashboard/merchants', label: 'Merchants', icon: Store            },
  { href: '/admin/dashboard/topups',    label: 'Credits',   icon: CreditCard       },
  { href: '/admin/dashboard/lookups',   label: 'Lookups',   icon: List             },
]
```

Active 判断逻辑（同 merchant）：
```ts
const isActive =
  item.href === '/admin/dashboard'
    ? pathname === '/admin/dashboard'      // Overview 精确匹配
    : pathname.startsWith(item.href)       // 其他前缀匹配
```

---

## 5. 新增子页面步骤

以新增 `subscriptions/` 为例：

**1. 创建文件**
```
dashboard/subscriptions/
├── page.tsx                ← Server Component
└── SubscriptionsTable.tsx  ← Client Component
```

**2. page.tsx 模板**
```tsx
// src/app/admin/dashboard/subscriptions/page.tsx
import { prisma } from '@/lib/prisma'
import SubscriptionsTable from './SubscriptionsTable'

export default async function AdminSubscriptionsPage() {
  // No session check needed — layout.tsx handles it
  const subs = await prisma.merchantSubscription.findMany({ ... })

  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">Subscriptions</h1>
      <p className="text-sm text-gray-500 mb-6">...</p>
      <SubscriptionsTable subs={subs} />
    </div>
  )
}
```

**3. 加进 AdminShell navItems**
```ts
{ href: '/admin/dashboard/subscriptions', label: 'Subscriptions', icon: Receipt },
```

Header 和 Sidebar 自动出现，无需额外配置。

---

## 6. 旧文件迁移对照

| 旧路径 | 新路径 | 备注 |
|---|---|---|
| `admin/dashboard/page.tsx` | `admin/dashboard/page.tsx` | 简化，去掉自己的 header/session |
| `admin/dashboard/MerchantTable.tsx` | `admin/dashboard/merchants/MerchantTable.tsx` | 不动 |
| `admin/dashboard/SignOutButton.tsx` | 废弃 | AdminShell 内置 sign out |
| `admin/lookups/page.tsx` | `admin/dashboard/lookups/page.tsx` | 简化，去掉 header |
| `admin/lookups/LookupsTable.tsx` | `admin/dashboard/lookups/LookupsTable.tsx` | 不动 |
| `admin/topups/page.tsx` | `admin/dashboard/topups/page.tsx` | 简化，去掉 header |
| `admin/topups/TopupsTable.tsx` | `admin/dashboard/topups/TopupsTable.tsx` | 不动 |

---

## 7. 注意事项

| 事项 | 说明 |
|---|---|
| Decimal → number | Prisma Decimal 传给 Client Component 前必须 `Number()` 转换 |
| Date → string | Date 传给 Client Component 前必须 `.toISOString()` |
| Session 验证 | `layout.tsx` 已处理，子页面 `page.tsx` 不需要重复 |
| `SignOutButton.tsx` | 已废弃，AdminShell 内置，可删除 |
| 深色主题 | Admin 保持 `bg-gray-950`，与 merchant 浅色主题完全独立 |
| 旧路由 | `/admin/lookups`、`/admin/topups` 旧路由会 404，需更新任何硬编码链接 |

---

## 8. 用词与主题规范

- Admin UI 全程英文（无需 i18n）
- 深色主题：`bg-gray-950`（页面）/ `bg-gray-900`（header/sidebar）
- Teal accent：`text-teal-400` / `bg-jio-teal`
- Amber：pending 状态警示
- 所有 table 用 `admin-card` CSS class（已有）
