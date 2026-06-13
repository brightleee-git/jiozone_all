# jio.zone — Unified Header & i18n Language System

> **Scope:** Header 统一设计 + 语言切换逻辑 + i18n 使用规范  
> **适用页面:** 所有 merchant 页面 (register, login, dashboard, 未来的 store page)

---

## 1. 设计目标

| 目标 | 说明 |
|---|---|
| 统一 Header | 所有页面用同一个 `<Topbar>` 组件，样式一致 |
| 语言优先级 | 已登录 → 用 DB 的 `preferredLang`；未登录 → 用 localStorage |
| i18n 集中管理 | 全部文字在 `en.ts / zh.ts / ms.ts` 定义，**页面不能出现硬编码文字** |
| 语言同步 | 切换语言时，如已登录则在 DashboardShell 同步更新 DB `merchants.preferred_lang` |

---

## 2. Header 统一设计

### 2.1 视觉规格

```
┌─────────────────────────────────────────────────────────────┐
│  [≡] [jio.zone logo] Merchant Portal    [EN] [中文] [BM]  │  ← bg-white, h-14 (56px)
├─────────────────────────────────────────────────────────────┤
│  ████████████████████████████████████████████████████████  │  ← 3px gradient bar
└─────────────────────────────────────────────────────────────┘

Gradient: green(#26C18E) → amber(#F5A623) → blue(#3B7FE8)
           0%──────28%    38%──────50%     62%──────100%

Mobile: hamburger [≡] shown, "Merchant Portal" text hidden on xs
```

### 2.2 语言切换按钮样式

```tsx
// 选中状态
className="bg-blue-50 text-blue-700 border-blue-200"

// 未选中状态
className="text-gray-500 border-gray-200 hover:bg-gray-50"

// 共同样式
className="text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors"
```

### 2.3 Topbar 组件位置

```
src/components/layout/Topbar.tsx   ← 统一组件
```

### 2.4 Topbar Props 设计

```tsx
interface TopbarProps {
  onMenuClick?:   () => void    // mobile hamburger — register page 用（有 StepSidebar）
  menuOpen?:      boolean       // 控制 hamburger ↔ × 图标切换
  showLoginLink?: boolean       // true = 显示 Login 按钮（register page）
                                // false/undefined = 显示 notification bell（dashboard 通过 DashboardShell）
}
```

> ⚠️ **注意：** Topbar 本身不处理语言 DB 同步。
> - 未登录页面：切换语言只更新 `localStorage + UI`
> - 已登录页面：语言 DB 同步在 `DashboardShell.tsx` 里处理，Topbar 不需要 `merchantId`

### 2.5 各页面 Topbar 用法

| 页面 | 用法 |
|---|---|
| `/merchant/register` | `<Topbar onMenuClick={openSidebar} menuOpen={sidebarOpen} showLoginLink />` |
| `/merchant/login` | `<Topbar />` |
| `/merchant/reset-password` | `<Topbar />` |
| `SuccessScreen` | `<Topbar />` |
| `/merchant/dashboard/*` | `<Topbar onMenuClick={...} menuOpen={...} />` — 由 DashboardShell 渲染，notification bell 自动显示 |

### 2.6 完整 Topbar 组件（实际代码）

```tsx
// src/components/layout/Topbar.tsx
'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useLang } from '@/lib/i18n/useLang'
import type { LangKey } from '@/lib/i18n/translations'

const LANGS: { key: LangKey; label: string }[] = [
  { key: 'en', label: 'EN'   },
  { key: 'zh', label: '中文' },
  { key: 'ms', label: 'BM'   },
]

interface Props {
  onMenuClick?:   () => void
  menuOpen?:      boolean
  showLoginLink?: boolean
}

export default function Topbar({ onMenuClick, menuOpen, showLoginLink }: Props) {
  const { lang, setLang, t } = useLang()

  return (
    <header className="relative bg-white z-10 flex-shrink-0">
      <div className="px-4 md:px-6 h-[56px] flex items-center gap-3">

        {/* Mobile hamburger */}
        <button
          onClick={onMenuClick}
          className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-[5px] flex-shrink-0 rounded-lg hover:bg-gray-50 transition-colors"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? (
            <span className="relative w-5 h-5 flex items-center justify-center">
              <span className="absolute w-5 h-[1.5px] bg-gray-600 rounded-full rotate-45" />
              <span className="absolute w-5 h-[1.5px] bg-gray-600 rounded-full -rotate-45" />
            </span>
          ) : (
            <>
              <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
              <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
              <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
            </>
          )}
        </button>

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
          <Image src="/jio.png" alt="jio.zone" width={110} height={40}
            style={{ height: '40px', width: 'auto' }} priority />
          <span className="text-xs text-gray-400 border-l border-gray-200 pl-2.5 hidden sm:block">
            {t.merchantPortal}
          </span>
        </Link>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-1.5">
          {LANGS.map(l => (
            <button key={l.key} onClick={() => setLang(l.key)}
              className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
                lang === l.key
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'text-gray-500 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {l.label}
            </button>
          ))}

          {/* Login link — register page only */}
          {showLoginLink && (
            <Link href="/merchant/login"
              className="ml-1 text-xs font-medium text-jio-blue border border-blue-200 bg-blue-50 px-3 py-1.5 rounded-full hover:bg-blue-100 transition-colors">
              {t.loginBtn}
            </Link>
          )}

          {/* Notification bell — dashboard (when showLoginLink is false/undefined) */}
          {!showLoginLink && (
            <button className="relative ml-1 w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors">
              <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
                <path d="M7.5 2a4.5 4.5 0 0 1 4.5 4.5v2.5l1 1.5H2l1-1.5V6.5A4.5 4.5 0 0 1 7.5 2Z" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M6 12.5a1.5 1.5 0 0 0 3 0" stroke="currentColor" strokeWidth="1.2"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Three-colour gradient line */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px]"
        style={{
          background: 'linear-gradient(to right, #26C18E 0%, #26C18E 28%, #F5A623 38%, #F5A623 50%, #3B7FE8 62%, #3B7FE8 100%)',
        }}
      />
    </header>
  )
}
```

---

## 3. LangProvider — 语言状态管理

### 3.1 文件位置

```
src/lib/i18n/useLang.tsx
```

### 3.2 LangProvider Props

```tsx
interface LangProviderProps {
  children:     React.ReactNode
  initialLang?: string      // 从 DB 读出的 merchant.preferredLang（已登录页面用）
}
```

### 3.3 语言初始化优先级

```
1. initialLang (props) ← Server Component 从 DB 读出，最高优先级
2. localStorage['jiozone_lang'] ← 用户上次手动选择
3. 'en' ← 默认 fallback
```

### 3.4 完整 useLang 实现

```tsx
// src/lib/i18n/useLang.tsx
'use client'
import {
  createContext, useContext, useState,
  type ReactNode,
} from 'react'
import { translations } from './translations'
import type { LangKey } from './translations'

interface LangContextValue {
  lang:    LangKey
  setLang: (l: LangKey) => void
  t:       typeof translations['en']
}

const LangContext = createContext<LangContextValue | null>(null)

const STORAGE_KEY = 'jiozone_lang'

export function LangProvider({
  children,
  initialLang,
}: {
  children:     ReactNode
  initialLang?: string
}) {
  const [lang, setLangState] = useState<LangKey>(() => {
    // 1. Server-provided (DB preferredLang) — 最高优先级
    if (initialLang && initialLang in translations) {
      return initialLang as LangKey
    }
    // 2. localStorage (client-side only, skip during SSR)
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored && stored in translations) return stored as LangKey
    }
    // 3. Default
    return 'en'
  })

  const setLang = (l: LangKey) => {
    setLangState(l)
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, l)
    }
  }

  return (
    <LangContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be used inside LangProvider')
  return ctx
}
```

---

## 4. 各页面的语言加载方式

### 4.1 未登录页面（register、login、reset-password、SuccessScreen）

语言来源：`localStorage` only，无需传 `initialLang`。

```tsx
// src/app/layout.tsx  (Root layout)
import { LangProvider } from '@/lib/i18n/useLang'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>
        <SessionWrapper>
          <LangProvider>          {/* ← 无 initialLang，用 localStorage */}
            {children}
          </LangProvider>
        </SessionWrapper>
      </body>
    </html>
  )
}
```

**Register page — 有 StepSidebar，需传 hamburger props：**

```tsx
// src/app/merchant/register/page.tsx
<Topbar onMenuClick={openSidebar} menuOpen={sidebarOpen} showLoginLink />
```

**Login / SuccessScreen — 无 sidebar，无额外 props：**

```tsx
<Topbar />
```

### 4.2 已登录页面（dashboard）

语言来源：DB `merchant.preferredLang`（Server Component 读出后传入 `LangProvider`）。  
语言 DB 同步：在 `DashboardShell.tsx` 里处理（见下方），**Topbar 不负责**。

```tsx
// src/app/merchant/dashboard/layout.tsx  (Server Component)
import { requireMerchantSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { LangProvider } from '@/lib/i18n/useLang'
import DashboardShell from './DashboardShell'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session  = await requireMerchantSession()
  const merchant = await prisma.merchant.findUnique({
    where:  { id: session.merchantId },
    select: {
      id:             true,
      storeName:      true,
      status:         true,
      creditBalance:  true,
      lowCreditAlert: true,
      preferredLang:  true,
      photos:         { where: { type: 'LOGO' }, take: 1, select: { url: true } },
    },
  })

  return (
    <LangProvider initialLang={merchant.preferredLang}>
      <DashboardShell merchant={{
        ...merchant,
        creditBalance:  Number(merchant.creditBalance),
        lowCreditAlert: Number(merchant.lowCreditAlert),
        logoUrl: merchant.photos[0]?.url ?? null,
      }}>
        {children}
      </DashboardShell>
    </LangProvider>
  )
}
```

**DashboardShell 处理语言 DB 同步：**

```tsx
// src/app/merchant/dashboard/DashboardShell.tsx  (Client Component)
'use client'
import Topbar from '@/components/layout/Topbar'
import { useLang } from '@/lib/i18n/useLang'
import type { LangKey } from '@/lib/i18n/translations'

export default function DashboardShell({ merchant, children }) {
  const { lang, setLang } = useLang()

  const handleLangChange = async (key: LangKey) => {
    setLang(key)   // 立即更新 UI + localStorage
    // 同步到 DB
    await fetch('/api/merchants/lang', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ lang: key }),
    }).catch(() => {})  // fire-and-forget
  }

  // 注意：setLang 从 LangProvider 来，这里需要 intercept
  // 实际实现：useLang 的 setLang 已存 localStorage，
  // DashboardShell 在 Topbar 的语言按钮 onClick 里额外调用 API
  // 具体做法见下方 Section 6

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Topbar onMenuClick={toggleSidebar} menuOpen={sidebarOpen} />
      {/* sidebar + children */}
    </div>
  )
}
```

---

## 5. i18n 文字管理规范

### 5.1 文件结构

```
src/lib/i18n/
├── en.ts           ← 英文（主文件，TypeScript as const，作为类型 source）
├── zh.ts           ← 中文（结构必须与 en.ts 完全一致）
├── ms.ts           ← 马来文（结构必须与 en.ts 完全一致）
└── translations.ts ← re-export 汇总
```

### 5.2 translations.ts

```ts
// src/lib/i18n/translations.ts
import en from './en'
import zh from './zh'
import ms from './ms'

export const translations = { en, zh, ms } as const
export type LangKey = keyof typeof translations
export type TranslationKeys = typeof en
```

### 5.3 定义新文字的规范

**所有页面文字必须在三个语言文件中同时定义。**

```ts
// en.ts 新增
resetPasswordTitle: 'Reset your password',
resetPasswordSub:   'Enter your email to receive a reset link',
resetSendBtn:       'Send reset link',
resetSending:       'Sending…',
resetSuccess:       'Reset link sent to your email.',

// zh.ts 对应新增
resetPasswordTitle: '重置密码',
resetPasswordSub:   '输入您的邮箱以接收重置链接',
resetSendBtn:       '发送重置链接',
resetSending:       '发送中…',
resetSuccess:       '重置链接已发送到您的邮箱。',

// ms.ts 对应新增
resetPasswordTitle: 'Set semula kata laluan',
resetPasswordSub:   'Masukkan e-mel anda untuk menerima pautan',
resetSendBtn:       'Hantar pautan',
resetSending:       'Menghantar…',
resetSuccess:       'Pautan telah dihantar ke e-mel anda.',
```

### 5.4 带参数的翻译

用函数形式定义：

```ts
// en.ts
successSub: (name: string) =>
  `${name} is pending review. We'll verify within 1 business day.`,

// zh.ts
successSub: (name: string) =>
  `${name} 正在审核中，我们将在 1 个工作日内完成审核。`,

// 使用
<p>{t.successSub(merchant.storeName)}</p>
```

### 5.5 页面中使用规范

```tsx
'use client'
import { useLang } from '@/lib/i18n/useLang'

export default function SomePage() {
  const { lang, setLang, t } = useLang()

  return (
    <>
      {/* ✅ 正确：所有文字从 t 取 */}
      <h1>{t.loginTitle}</h1>
      <p>{t.loginSub}</p>
      <button>{t.loginBtn}</button>

      {/* ❌ 错误：硬编码文字 */}
      <h1>Welcome back</h1>
      <button>Sign in</button>
    </>
  )
}
```

---

## 6. 语言同步 API

### 6.1 端点

```
PATCH /api/merchants/lang
Body: { lang: 'en' | 'zh' | 'ms' }
Auth: 需要 NextAuth merchant session
```

### 6.2 实现

```ts
// src/app/api/merchants/lang/route.ts
import { NextResponse } from 'next/server'
import { getMerchantSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PATCH(req: Request) {
  const session = await getMerchantSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { lang } = await req.json()
  if (!['en', 'zh', 'ms'].includes(lang)) {
    return NextResponse.json({ error: 'Invalid lang' }, { status: 400 })
  }

  await prisma.merchant.update({
    where: { id: session.merchantId },
    data:  { preferredLang: lang },
  })

  return NextResponse.json({ ok: true })
}
```

### 6.3 调用时机与责任归属

| 场景 | 谁处理 | 行为 |
|---|---|---|
| 未登录，切换语言 | `Topbar` (`useLang.setLang`) | 只存 localStorage + 更新 UI，**不**调用 API |
| 已登录，切换语言 | `DashboardShell` | 存 localStorage + 更新 UI + 调用 `PATCH /api/merchants/lang` |
| 登录成功进入 dashboard | `dashboard/layout.tsx` | Server 读 DB `preferredLang` → 传给 `LangProvider` |
| 注册成功 | `SuccessScreen` → login | DB 默认 `'en'`，登录后 dashboard 读取 |

### 6.4 DashboardShell 语言同步实现模式

由于 `Topbar` 的语言按钮直接调用 `useLang().setLang()`，`DashboardShell` 需要在 `LangProvider` 的 `setLang` 外层做一个 wrapper，通过 override context 或在 Shell 层监听语言变化后调用 API：

**推荐做法：** `DashboardShell` 自己持有语言 override，wrap 一层：

```tsx
// DashboardShell.tsx 内
const { lang, setLang: setLangCtx } = useLang()

const handleLangChange = async (key: LangKey) => {
  setLangCtx(key)   // 更新 UI + localStorage
  fetch('/api/merchants/lang', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang: key }),
  }).catch(console.error)  // fire-and-forget
}

// 然后把 handleLangChange 传给语言切换按钮
// 或者直接在 DashboardShell 里渲染 Topbar 时用自定义语言按钮
```

---

## 7. 数据流总图

```
未登录页面 (register / login / reset-password / SuccessScreen)
──────────────────────────────────────────────────────────────
localStorage['jiozone_lang']
        │
        ▼
  LangProvider (Root layout, no initialLang)
        │
        ▼
  Topbar (no extra props / showLoginLink / onMenuClick)
  语言切换 → useLang.setLang() → localStorage + UI only


已登录页面 (dashboard/*)
──────────────────────────────────────────────────────────────
dashboard/layout.tsx (Server Component)
  → prisma.merchant.findUnique → merchant.preferredLang
        │
        ▼
  LangProvider (initialLang = merchant.preferredLang)
        │
        ▼
  DashboardShell (Client Component)
  ├── Topbar (onMenuClick, menuOpen)
  └── 语言切换 → setLang() + PATCH /api/merchants/lang (DB)
        │
        ▼
  {children} — 子页面通过 useLang() 读翻译，无需额外配置
```

---

## 8. 快速检查清单

新建或修改页面时，确认以下项目：

- [ ] 页面所有文字在 `en.ts / zh.ts / ms.ts` 三文件定义
- [ ] 页面使用 `const { t } = useLang()` 读取文字，**无硬编码**
- [ ] Register page：`<Topbar onMenuClick={openSidebar} menuOpen={sidebarOpen} showLoginLink />`
- [ ] Login / SuccessScreen / reset-password：`<Topbar />`（无 props）
- [ ] Dashboard 子页面：不直接渲染 `<Topbar>`，由 `DashboardShell` 统一处理
- [ ] 已登录页面的 `dashboard/layout.tsx` 从 DB 读 `preferredLang` 传给 `<LangProvider initialLang={...}>`
- [ ] Root layout 的 `<LangProvider>` 无 `initialLang`（fallback 用）
- [ ] 语言 DB 同步在 `DashboardShell` 处理，**不在 Topbar**

---

## 9. 常见错误

| 错误 | 原因 | 修复 |
|---|---|---|
| 切换语言后刷新恢复英文 | Server 重新渲染，`initialLang` 覆盖了 localStorage | 确保已登录页面 `layout.tsx` 读 DB `preferredLang` 后传入 |
| 切换语言，DB 没更新 | 语言同步逻辑没在 DashboardShell 实现 | DashboardShell 语言切换时调用 `PATCH /api/merchants/lang` |
| 新页面文字不跟着语言切换 | 用了硬编码字符串 | 全部改用 `t.xxx` |
| `useLang must be used inside LangProvider` | 组件在 LangProvider 外渲染 | 检查 layout.tsx 层级，确保包裹正确 |
| Topbar hamburger 在 dashboard 不显示 | 没传 `onMenuClick` | DashboardShell 传入 `onMenuClick={toggleSidebar}` |
| SuccessScreen 显示 notification bell | `showLoginLink` 未传，默认 `undefined`（falsy） | SuccessScreen 里 `<Topbar />` 不传任何 props，bell 会显示但无功能，可接受；或加 `showLoginLink` 隐藏 bell |
