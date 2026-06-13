# jio.zone — Security Architecture
> **Last Updated:** May 2026  
> **相关文件:** `multi_language.md`, `merchant_dashboard_architecture.md`

---

## 1. 防护层总览

```
请求进来
    │
    ▼
┌─────────────────────────────────────┐
│  middleware.ts  (Edge Runtime)      │  ← Layer 1: 路由保护
│  - 路由白名单/黑名单                  │
│  - Role 验证 (MERCHANT/ADMIN)       │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│  API Route                          │  ← Layer 2: API 安全
│  - Rate limiting (apiHelper)        │
│  - Session 验证 (apiHelper)         │
│  - Zod body 验证 (apiHelper)        │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│  业务逻辑 + Prisma                  │  ← Layer 3: 数据层
│  - ORM 防 SQL injection             │
│  - bcrypt 密码 hash (rounds=12)     │
│  - 只 select 需要的字段             │
└─────────────────────────────────────┘
```

---

## 2. API 权限分类表

### 公开 API（无需 session，middleware 白名单放行）

| Endpoint | Method | Rate Limit | 说明 |
|---|---|---|---|
| `/api/merchants/register` | POST | 10次/小时/IP | 新商家注册 |
| `/api/merchants/check-email` | GET | 30次/分钟/IP | 注册时实时检查邮箱 |
| `/api/merchants/forgot-password` | POST | 5次/小时/IP | 发送重置链接 |
| `/api/merchants/reset-password` | POST | 10次/15分钟/IP | 重置密码 |
| `/api/auth/*` | ANY | NextAuth 内建 | NextAuth 处理 |

### 需要 Merchant Session 的 API

| Endpoint | Method | 说明 |
|---|---|---|
| `/api/merchants/lang` | PATCH | 更新语言偏好 |
| `/api/upload` | POST | 上传图片 |
| `/api/geocode` | GET | 地址转坐标 |
| `/api/merchants/dashboard/*` | ANY | 所有 dashboard 相关 API |

### 需要 Admin Session 的 API

| Endpoint | Method | 说明 |
|---|---|---|
| `/api/admin/*` | ANY | 所有 admin 操作 |

---

## 3. middleware.ts 架构

**文件位置：** `src/middleware.ts`  
**运行环境：** Edge Runtime（不能用 Prisma、bcrypt、Node.js 内建模块）

```ts
// 公开 merchant API 白名单 — 新增公开 API 在这里加
const PUBLIC_MERCHANT_APIS = [
  '/api/merchants/register',
  '/api/merchants/check-email',
  '/api/merchants/forgot-password',
  '/api/merchants/reset-password',
]

// matcher — 新增受保护路由在这里加
export const config = {
  matcher: [
    '/merchant/dashboard/:path*',
    '/api/merchants/:path*',
    '/admin/dashboard/:path*',
    '/admin/lookups/:path*',
  ],
}
```

**新增受保护路由的步骤：**
1. `matcher` 加路径
2. middleware function 里加 role 检查
3. 如果是公开 API，加进 `PUBLIC_MERCHANT_APIS`

---

## 4. apiHelper.ts 使用规范

**文件位置：** `src/lib/apiHelper.ts`  
**所有 merchant API routes 必须通过这里做验证。**

### 4.1 需要登录的 API 模板

```ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

const mySchema = z.object({
  name: z.string().min(1),
  // ...
})

export async function POST(req: NextRequest) {
  // 1. Rate limit（按需加，endpoint 名字要唯一）
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:my-endpoint`, 20, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  // 2. 验证 session
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth
  // auth.merchantId 可用

  // 3. 验证 body
  const body = await validateBody(req, mySchema)
  if (body instanceof NextResponse) return body

  // 4. 业务逻辑
  try {
    // ... 用 auth.merchantId 和 body 做事
    return apiOk({ result: 'done' })
  } catch (err) {
    console.error('[my-endpoint]', err)
    return apiError('Internal server error', 500)
  }
}
```

### 4.2 公开 API 模板

```ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

// 不 import requireMerchantAuth — 公开 API 不需要
const mySchema = z.object({ email: z.string().email() })

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:my-public-endpoint`, 10, 60 * 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const body = await validateBody(req, mySchema)
  if (body instanceof NextResponse) return body

  try {
    // ...
    return apiOk({ message: 'ok' })
  } catch (err) {
    console.error('[my-public-endpoint]', err)
    return apiError('Internal server error', 500)
  }
}
```

### 4.3 响应格式

```ts
// 成功
apiOk({ data: '...' })          // 200
apiOk({ id: '...' }, 201)       // 201 Created

// 错误
apiError('Unauthorized', 401)
apiError('Validation failed', 400)
apiError('Internal server error', 500)

// 所有错误统一格式：
{ "error": "message" }
// validation 错误会附加 details：
{ "error": "Validation failed", "details": [{ "field": "email", "message": "Invalid email" }] }
```

---

## 5. 密码安全

| 项目 | 规范 |
|---|---|
| Hash 算法 | bcrypt，rounds=**12**（所有地方统一） |
| 最短长度 | 8 characters（Zod schema 验证） |
| Reset token | `crypto.randomBytes(32).toString('hex')`（64位 hex） |
| Token 有效期 | 1 小时 |
| 用完即销毁 | reset 成功后立即清空 `resetPasswordToken` + `resetPasswordExpires` |

---

## 6. Rate Limiting

**当前实现：** 内存 Map（`src/lib/apiHelper.ts`）  
**上线后：** 换 Upstash Redis（只改 `apiHelper.ts` 的 `rateLimit` 函数，所有 API 自动生效）

### 当前各 API 限制

| Endpoint | 限制 | 窗口 | 原因 |
|---|---|---|---|
| `register` | 10次 | 1小时 | 防止垃圾注册 |
| `check-email` | 30次 | 1分钟 | 用户打字时实时触发，需要宽松 |
| `forgot-password` | 5次 | 1小时 | 防邮箱枚举 + spam |
| `reset-password` | 10次 | 15分钟 | 防 token 暴力破解 |

### 换 Upstash Redis 步骤（上线时做）

```bash
npm install @upstash/ratelimit @upstash/redis
```

```ts
// .env 加
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

只需修改 `apiHelper.ts` 的 `rateLimit` 函数，其余代码不变。

---

## 7. 环境变量安全

### 当前 `.env` 问题（上线前必须处理）

| 变量 | 问题 | 处理方式 |
|---|---|---|
| `NEXTAUTH_SECRET` | 现在是弱字符串 | 换成 32 位随机 hex（见下方） |
| `NEXTAUTH_URL` | 现在是 localhost | 上线改成正式域名 |
| `DATABASE_URL` | 含明文密码 | 生产 DB 用独立强密码 |

### 生成安全的 NEXTAUTH_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

生产环境 `.env`：
```
NEXTAUTH_SECRET=<上面生成的64位hex>
NEXTAUTH_URL=https://jio.zone
```

### .gitignore 确认

```
# .gitignore 必须包含
.env
.env.local
.env.production
```

`.env` 绝对不能 commit 进 git。如果已经 commit 过，要用 `git filter-branch` 或 BFG 清除历史。

---

## 8. 安全信息泄露防护

| 场景 | 做法 |
|---|---|
| forgot-password 邮箱不存在 | 返回相同消息，不透露邮箱是否存在 |
| check-email 只返回 `taken: bool` | 不返回任何用户信息 |
| DB query select | 只取需要的字段，不用 `findUnique` 返回整行 |
| 错误信息 | 生产环境只返回 generic message，详情只 `console.error` |
| debug `console.log` | 上线前全部清除 |

---

## 9. 上线前 Security Checklist

### 必须完成

- [ ] `NEXTAUTH_SECRET` 换成 32 位随机 hex
- [ ] `NEXTAUTH_URL` 改成正式域名 `https://jio.zone`
- [ ] 生产 DB 密码强度足够
- [ ] `.env` 不在 git 历史里
- [ ] 清除所有 `console.log` debug 信息（特别是 forgot-password route）
- [ ] HTTPS 启用（确保所有 cookie 走 secure channel）

### 建议完成

- [ ] Admin 路径改成非 `/admin/`（降低被扫描风险）
- [ ] Upload API 加真实 MIME type 验证（不只靠 Sharp）
- [ ] 换 Upstash Redis rate limiting

### 可以之后做

- [ ] Security headers（`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`）
- [ ] CSP（Content Security Policy）
- [ ] 登录失败次数锁定（账号层面，现在只有 IP 层面）

---

## 10. 待做功能安全设计

### Upload API（当前缺口）
```ts
// 需要加
import { magic } from 'file-type'  // 验证真实 MIME type

const fileType = await magic.fromBuffer(buffer)
if (!['image/jpeg', 'image/png', 'image/webp'].includes(fileType?.mime ?? '')) {
  return apiError('Invalid file type', 400)
}
```

### QR Scan API（未来）
- Merchant 扫描 Buyer QR — 需要验证 merchant session + 信用余额
- 扫描结果要原子操作（扣信用 + 记录 Purchase 一起做，防止中间失败）

### Credit Topup API（未来）
- 金额验证（正数、合理范围）
- 不能在 API 层直接修改 `creditBalance`，要通过 `CreditTransaction` 审计链
