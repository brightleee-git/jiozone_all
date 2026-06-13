# jio.zone — Infrastructure & Architecture Decisions
**版本:** May 2026 v2  
**讨论范围:** 生产部署、App Wrap、实时通信、Auth 兼容性、存储、部署平台

---

## 1. 结论速览

| 议题 | 决定 | 原因 |
|---|---|---|
| 实时通信协议 | **Supabase Realtime**（底层 WebSocket） | 核销 + 未来 Chat，一个方案全覆盖 |
| 数据库托管 | **Supabase PostgreSQL** | 内建 PgBouncer，迁移成本零（改一行 DATABASE_URL） |
| Auth | **NextAuth 继续用，不换** | 单独签发 Supabase Token，职责分离 |
| 图片/文件存储 | **Cloudflare R2** | 零 egress，CDN 加速，容器无状态化 |
| Next.js 部署 | **Fly.io Singapore（阶段一）→ VPS + Coolify（阶段二）** | 新马最低延迟，性价比最优 |
| 本地开发 | **Laragon 继续用** | 核销逻辑先用 polling 跑通，上线前再切 Supabase |
| App Wrap | **Capacitor WebView** | Auth/Cookie 兼容，Supabase SDK 处理断线重连 |
| 后台推送 | **FCM Push Notification** | App 进后台时 WebSocket 断开，FCM 补位 |

---

## 2. 为什么选 Supabase Realtime，不是 SSE

### 原始需求
- 用户碰 NFC → 核销请求推送给商家（当下需求）
- Chat with Seller（约 1 年后）

### SSE 的问题
SSE 是单向的（Server → Client）。核销推送够用，但 Chat 需要双向，届时必须推倒重来。

### Supabase Realtime 的优势
- 底层是 WebSocket，原生双向
- 现在用 Postgres Changes 做核销推送
- 1 年后加 Broadcast channel 做 Chat，**零架构改动**
- 内建处理多节点同步（Elixir 集群），不需要自建 Redis
- SDK 处理 App WebView 断线重连

### 为什么不自建 WebSocket
Next.js App Router 不原生支持 WebSocket，需要独立服务器。自建等于重复造 Supabase Realtime 已经做好的东西。

---

## 3. 部署平台选型

### 为什么不用 Vercel
- Per-seat 定价：2人团队 $40/月起，还没算 bandwidth
- Bandwidth 超出 1TB 后 $0.15/GB，图片重的场景容易踩坑
- Serverless 函数 30 秒超时（长任务受影响）

### 阶段一：Fly.io Singapore
```
优势：
✅ sin 节点，JB/SG 用户延迟 5-15ms
✅ 持久化 Container，长连接无限制，无超时
✅ Docker 原生，fly launch 快速部署
✅ 无 per-seat，按用量计费
✅ ~$10-20 USD/月

注意：
⚠️ IPv4 单独收费 $2/月 → 用共享 IPv4 节省
⚠️ fly.toml 设置 auto_stop_machines = false 保持长连接
```

### 阶段二：VPS + Coolify（商家 200+ 家后评估）
```
优势：
✅ DigitalOcean Singapore 节点
✅ 固定价格，20TB+ bandwidth 无忧
✅ Coolify：git push 部署、SSL、监控（开源版 Vercel/Heroku）
✅ $12-24 USD/月

迁移成本极低：
阶段一已用 Docker → 换一个 git webhook 地址，零业务改动
```

### 全链路流量路径（新加坡节点）
```
用户碰 NFC
  → Fly.io Singapore（Next.js 处理逻辑）    ~5ms
  → Supabase PostgreSQL（Singapore region）  ~5ms
  → Supabase Realtime 广播（WebSocket）      ~10ms
  → 商家 App 实时收到

全链路总延迟：100-200ms 内完成
```

---

## 4. 核销流程设计

### NFC 触发流程
```
用户手机碰 NFC tag（tag 内含 merchantId）
  → 打开 jio.zone/scan/[merchantId]
  → 检查登录状态（未登录 → 先登录）
  → 自动发送核销请求 { merchantId, userId, couponId? }
  → 等待商家确认（2分钟超时）

商家 App（Supabase Realtime 长连接）
  → 收到 pending_scan 事件 → 弹出确认 UI
  → 商家输入金额（或扫收据）
  → 点确认 → POST /api/scan/confirm
  → 扣 credit pool，记录 Purchase，通知用户
```

### /scan 页面性能要求
NFC 触发后用户在等待，页面必须极快：
- 极致 Code Splitting，只保留核销确认逻辑
- 不加载 dashboard 相关 JS bundle
- 新马 4G/5G 切换频繁，bundle 要小

### pending_scans 表（做 Scan flow 时加入 schema）
```prisma
model PendingScan {
  id          String    @id @default(uuid())
  merchantId  String    @map("merchant_id")
  userId      String    @map("user_id")
  couponId    String?   @map("coupon_id")
  amount      Decimal?  @db.Decimal(10, 2)    // 商家填入后才有
  receiptUrl  String?   @map("receipt_url")   // 可选，商家扫收据
  status      String    @default("PENDING")
  // PENDING | CONFIRMED | REJECTED | EXPIRED
  expiresAt   DateTime  @map("expires_at")    // 2 分钟超时
  createdAt   DateTime  @default(now()) @map("created_at")
  confirmedAt DateTime? @map("confirmed_at")

  merchant Merchant @relation(fields: [merchantId], references: [id])
  user     User     @relation(fields: [userId], references: [id])
  coupon   Coupon?  @relation(fields: [couponId], references: [id])

  @@index([merchantId, status])
  @@index([expiresAt])
  @@map("pending_scans")
}
```

### Scan API 端点
```
POST   /api/scan/request           ← 用户碰 NFC 后触发
PATCH  /api/scan/[scanId]/confirm  ← 商家确认（输入金额）
PATCH  /api/scan/[scanId]/reject   ← 商家拒绝
GET    /api/scan/[scanId]/status   ← 用户轮询等结果
```

---

## 5. Auth 设计

### 现有 Auth（主体完全不动）
- NextAuth.js 4，JWT strategy（JWE 加密，A256GCM）
- Merchant：`merchant-credentials` provider
- Admin：`admin-credentials` provider
- Cookie-based session

### 关键问题：NextAuth JWT 与 Supabase 不兼容
```
NextAuth 默认：JWE 加密（A256GCM）← Supabase 无法解析
Supabase 期望：JWS 签名（HS256） ← 标准未加密 JWT

❌ 错误做法：改 NextAuth 的 encode/decode（破坏现有 session）
✅ 正确做法：单独签发专供 Supabase 用的轻量 JWT，职责分离
```

### 解法：新建 supabaseToken.ts
```ts
// src/lib/supabaseToken.ts
import { SignJWT } from 'jose'

export async function getSupabaseToken(merchantId: string) {
  const secret = new TextEncoder().encode(process.env.NEXTAUTH_SECRET)
  
  return await new SignJWT({ 
    sub: merchantId,
    role: 'authenticated',
    merchantId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('1h')
    .sign(secret)
}
```

职责分离：
- NextAuth JWT → 管 session、API 鉴权（完全不动）
- Supabase Token → 仅作 Realtime 订阅的入场券，1小时有效

### 新建 API 端点
```ts
// src/app/api/auth/supabase-token/route.ts
import { getMerchantSession } from '@/lib/auth'
import { getSupabaseToken } from '@/lib/supabaseToken'
import { NextResponse } from 'next/server'

export async function GET() {
  const session = await getMerchantSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  
  const token = await getSupabaseToken(session.merchantId)
  return NextResponse.json({ token })
}
```

### Supabase Dashboard 配置
```
Settings → API → JWT Secret = NEXTAUTH_SECRET 的原始字符串
⚠️ 注意：确认格式一致（Base64 编码要对齐）
```

### 前端初始化 Supabase Client
```ts
// 建立 Realtime 连接时调用
const { token } = await fetch('/api/auth/supabase-token').then(r => r.json())

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    global: {
      headers: { Authorization: `Bearer ${token}` }
    }
  }
)
```

### Cookie SameSite（上线前加，两行代码）
```ts
// src/lib/authOptions.ts — 新增
cookies: {
  sessionToken: {
    name: 'next-auth.session-token',
    options: {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/',
      secure: true,
    },
  },
},
```

### App Wrap（Capacitor WebView）兼容性

| 项目 | 状态 | 说明 |
|---|---|---|
| JWT + Credentials | ✅ 兼容 | WebView Cookie 支持正常 |
| localStorage（语言偏好）| ✅ 兼容 | WebView localStorage 正常 |
| 文件上传（HEIC/PDF）| ✅ 兼容 | 已支持 |
| Cookie SameSite | ⚠️ 上线前处理 | 见上方配置 |
| Supabase Realtime | ✅ 兼容 | SDK 自动处理断线重连 |
| Google/FB OAuth（买家）| ⚠️ 未来处理 | 做 Buyer Auth 时用 Capacitor 专用插件 |
| iOS NFC → App 跳转 | ⚠️ App 上线时处理 | Universal Links（App Site Association） |

---

## 6. 数据库连接策略

### 直连 5432 vs Pooler 6543

| 场景 | 连接方式 | 原因 |
|---|---|---|
| 单实例（阶段一）| 直连 5432 | 最低延迟，完整 Postgres 特性，错误排查方便 |
| 多实例（扩展后）| Pooler 6543 | 防止多实例连接数爆炸超过 max_connections |

### .env 两个都存，切换只改一行
```env
# 当前使用（单实例直连）
DATABASE_URL="postgresql://postgres:[pass]@db.[project].supabase.co:5432/postgres?connection_limit=10"

# 备用（多实例水平扩展时切换）
DATABASE_URL_POOLER="postgresql://postgres.[project]:[pass]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"
```

`connection_limit` 参考值：
- Supabase Micro：5-10
- Supabase Small：10-20
- Supabase Medium：20-40

---

## 7. 图片/文件存储：Cloudflare R2

### 为什么必须迁出 public/uploads/
- Fly.io 容器重启 → `public/uploads/` 文件**全部丢失**
- 容器必须无状态（Stateless）才能水平扩展
- 文件留在服务器 = 单点故障

### R2 优势
- **零 egress 费用**（AWS S3 是 $0.09/GB，差距巨大）
- Cloudflare CDN 全球加速，新马访问极快
- 10GB 免费，超出仅 $0.015/GB
- S3 兼容 API，改动量极小

### 改动范围
```
上线前只需改一个文件：
src/app/api/upload/route.ts
  → sharp 处理后，改为上传到 R2
  → 返回 R2 CDN URL（格式与现在的本地 URL 类似，DB 结构不变）
```

```env
# Cloudflare R2（上线前加）
R2_ACCOUNT_ID="***"
R2_ACCESS_KEY_ID="***"
R2_SECRET_ACCESS_KEY="***"
R2_BUCKET_NAME="jiozone-uploads"
NEXT_PUBLIC_R2_PUBLIC_URL="https://[custom-domain].r2.dev"
```

---

## 8. 并发能力

| 商家规模 | Next.js | DB | Realtime | 状态 |
|---|---|---|---|---|
| 100 家 | Fly.io Micro | Supabase Micro | 轻松 | ✅ |
| 500 家 | Fly.io Small | Supabase Small | 轻松 | ✅ |
| 1000 家 | Fly.io Medium 或多实例 | Supabase Medium | Elixir 集群 | ✅ |
| 2000+ 家 | VPS + Coolify 多节点 | Supabase upgrade | 评估 | 📋 |

---

## 9. App 后台推送架构

```
用户提交核销请求
  ├── Supabase Realtime 推送（商家 App 在前台）← 实时 WebSocket
  └── FCM Push Notification（商家 App 在后台）← 离线推送

商家点通知 → App 回到前台
  → Supabase SDK 自动重连
  → 弹出确认 UI
```

FCM 集成：`@capacitor/push-notifications`，App 上线时加，**现在不需要**。

---

## 10. 生产部署路线图

### 阶段一：现在（本地继续开发）
```
✅ Laragon PostgreSQL 本地
✅ NextAuth 不动
⬜ Store Settings
⬜ Public Store Page
⬜ Scan QR flow（polling 先跑通逻辑）
```

### 阶段二：上线前（约 1-2 天，一次性处理）
```
1.  开 Supabase 项目（Pro，Singapore region）
2.  pg_dump 本地 → restore 到 Supabase
3.  改 DATABASE_URL 指向 Supabase:5432
4.  开 Cloudflare R2，改 upload/route.ts
5.  新建 src/lib/supabaseToken.ts
6.  新建 src/app/api/auth/supabase-token/route.ts
7.  Supabase Dashboard 配置 JWT Secret
8.  authOptions.ts 加 Cookie SameSite
9.  Scan 前端 polling → Supabase Realtime channel
10. 部署 Next.js 到 Fly.io Singapore（fly launch）
```

### 阶段三：App 上线
```
Capacitor WebView wrap
@capacitor/push-notifications（FCM）
visibilitychange 监听 → App 回前台重连 Supabase
iOS Universal Links（NFC 触发直接唤起 App）
```

### 阶段四：Chat with Seller（约 1 年后）
```
Supabase Realtime Broadcast channel（现有服务，零新增成本）
加 Chat UI + messages 表
不改任何现有代码
```

### 阶段五：规模扩张（200+ 家评估）
```
Fly.io → VPS + Coolify（迁移成本：改 git webhook 地址）
DATABASE_URL 5432 → 6543 Pooler
```

---

## 11. 现有代码改动清单

| 文件 | 改动 | 时机 |
|---|---|---|
| `src/lib/authOptions.ts` | 加 Cookie SameSite（2行）| 上线前 |
| `src/lib/supabaseToken.ts` | **新建**，签发 Supabase JWT | 上线前 |
| `src/app/api/auth/supabase-token/route.ts` | **新建**，返回 token | 上线前 |
| `src/app/api/upload/route.ts` | sharp 后改上传 R2 | 上线前 |
| `.env` | 加 Supabase、R2 变量 | 上线前 |
| 核销前端 | polling → Supabase channel | 上线前 |
| `schema.prisma` | 加 `PendingScan` 表 | 做 Scan flow 时 |

**⚠️ auth.ts、adminAuth.ts、所有 provider 逻辑 → 完全不动**

---

## 12. 新增环境变量

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://[project].supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="***"
SUPABASE_SERVICE_ROLE_KEY="***"        ← 仅服务器端，不加 NEXT_PUBLIC_

# Database
DATABASE_URL="postgresql://postgres:[pass]@db.[project].supabase.co:5432/postgres?connection_limit=10"
DATABASE_URL_POOLER="postgresql://..."  ← 备用，多实例时切换

# Cloudflare R2
R2_ACCOUNT_ID="***"
R2_ACCESS_KEY_ID="***"
R2_SECRET_ACCESS_KEY="***"
R2_BUCKET_NAME="jiozone-uploads"
NEXT_PUBLIC_R2_PUBLIC_URL="https://[custom-domain].r2.dev"

# FCM（App 上线时加）
FCM_SERVER_KEY="***"
```

---

## 13. 费用估算

| 服务 | 费用/月 | 备注 |
|---|---|---|
| Supabase Pro | ~$25-50 USD | PostgreSQL + Realtime，Singapore region |
| Fly.io Singapore | ~$10-20 USD | Next.js，共享 IPv4 省 $2/月 |
| Cloudflare R2 | ~$0-5 USD | 10GB 免费，零 egress |
| FCM | 免费 | Google Firebase |
| **合计** | **~$35-75 USD/月** | Phase 1 完整栈 |

10 家商家年费 RM 10,000 → 全年基础设施约 RM 1,500-3,000 → **完全覆盖，盈利空间充足。**
