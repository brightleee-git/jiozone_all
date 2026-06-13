# jio.zone — Schedule & Discount System
# 时间段 × VIP × Coupon 折扣系统
# Last Updated: May 2026 (v9)

---

## 1. 设计背景

餐饮行业有明显的峰谷问题。jio.zone 的创新：

1. **User 进 `/pay` 页面时实时显示当前折扣** — 完全透明
2. **"Next quiet hour" 引导** — 旺市显示"下午 2:30 有 30% off"，真正错峰
3. **可视化周历** — Merchant 点格子选场景，5分钟设好
4. **VIP tier × 场景矩阵** — 不同 VIP 在不同时段享不同折扣

---

## 2. 四种场景（ScenarioType）

v9 新增 CLOSED：

| 场景 | 颜色 | 含义 | Scan 行为 |
|---|---|---|---|
| PEAK | 🔴 #EF4444 深红 | 旺市，低/无折扣 | 正常，但折扣低 |
| NORMAL | 🔵 #93C5FD 中蓝 | 正常营业 | 正常 |
| QUIET | 🟢 #D1FAE5 浅绿 | 淡市，高折扣 | 正常，折扣高 |
| CLOSED | ⬜ 灰 | 不营业 | **Reject**，显示"store is closed" |

**颜色逻辑：Peak 最鲜艳（抢眼），Quiet 最柔和（邀请感）**

---

## 3. 折扣矩阵（VIP tier × 场景）

```
              PEAK    NORMAL    QUIET
非 VIP         0%      0%        0%
Tier 1 (Bronze) 0%     5%       10%
Tier 2 (Silver) 5%    10%       15%
Tier 3 (Gold)  10%    15%       20%
```

Merchant 自己填，每格一个数字（0-100%）。Admin 可设默认值。

---

## 4. 周历设计

### 两份独立周历

**平日（WEEKDAY）**：Mon-Fri，1=Mon 2=Tue 3=Wed 4=Thu 5=Fri
**周末/假日（WEEKEND_PH）**：6=Sat, 0=Sun, 99=PH

每格 = 1小时 (hourSlot 0-23)，存一个 ScenarioType。

### 四个营业模板（src/lib/scheduleTemplates.ts）

| 模板 | 营业时间 | Peak | Quiet | Closed |
|---|---|---|---|---|
| Early Bird | 6am–3pm | 6–9am（早餐）| 11am–2pm（收摊前）| 3pm–6am |
| Regular | 10am–10pm | 12–2pm, 6–9pm（午晚餐）| 3–5pm（下午茶）| 10pm–10am |
| Night Market | 5pm–2am | 7–11pm（夜市）| 12–2am（宵夜）| 2am–5pm |
| 24 Hours | 全天 | 12–2pm, 6–9pm | 0–5am（深夜）| 无 |

Admin 可在 `/admin/dashboard/defaults` 编辑每个模板。
Merchant 在周历页面通过"Load template"下拉 load 进格子，可继续微调。

---

## 5. 突发休假（MerchantHoliday）

```prisma
model MerchantHoliday {
  id         String   @id @default(uuid())
  merchantId String
  date       DateTime @db.Date
  reasonEn   String?
  reasonZh   String?
  reasonMs   String?
  createdAt  DateTime @default(now())

  @@unique([merchantId, date])
  @@index([merchantId, date])
}
```

Scan 时额外查今天是否有 Holiday 记录。有 → reject，显示 reason。

---

## 6. 公共假日（Public Holiday）

数据来源：`https://sabah-holiday.dydxsoft.my/api/johor/{year}.json`

存入 Lookup 表：`type='PUBLIC_HOLIDAY'`, `code='YYYY-MM-DD'`

内存 Set 缓存（O(1) 查询）：

```ts
let PH_SET: Set<string> | null = null

async function isPublicHoliday(date: Date): Promise<boolean> {
  if (!PH_SET) {
    const rows = await prisma.lookup.findMany({
      where: { type: 'PUBLIC_HOLIDAY', country: 'MY', isActive: true },
      select: { code: true },
    })
    PH_SET = new Set(rows.map(r => r.code))
  }
  return PH_SET.has(date.toISOString().split('T')[0])
}

function clearPHCache() { PH_SET = null }
```

PH 日 → scheduleType = 'WEEKEND_PH', dayOfWeek = 99

---

## 7. DB 表结构

### MerchantSchedule
```prisma
model MerchantSchedule {
  id           String       @id @default(uuid())
  merchantId   String
  scheduleType String       // 'WEEKDAY' | 'WEEKEND_PH'
  dayOfWeek    Int          // 1-5 (weekday) | 0,6,99 (weekend/PH)
  hourSlot     Int          // 0-23
  scenarioType ScenarioType // PEAK | NORMAL | QUIET | CLOSED

  @@unique([merchantId, scheduleType, dayOfWeek, hourSlot])
  @@index([merchantId, scheduleType, dayOfWeek, hourSlot])
}
```

### MerchantDiscountMatrix
```prisma
model MerchantDiscountMatrix {
  id         String  @id @default(uuid())
  merchantId String
  vipTierId  String? // null = 非 VIP

  peakPct    Int @default(0)
  normalPct  Int @default(0)
  quietPct   Int @default(0)

  @@unique([merchantId, vipTierId])
}
```

### MerchantVipTier
```prisma
model MerchantVipTier {
  id         String  @id @default(uuid())
  merchantId String
  tierLevel  Int     // 1=Bronze 2=Silver 3=Gold
  tierName   String
  tierNameZh String?
  tierNameMs String?
  minVisits  Int     @default(0)
  minSpent   Decimal @default(0)
  isActive   Boolean @default(true)

  @@unique([merchantId, tierLevel])
}
```

### MerchantHoliday（v9 新增）
见第5节。

### Lookup 表的 type 值

| type | 用途 |
|---|---|
| `DEFAULT_SCHEDULE` | Admin 设的新商家默认周历（code=WEEKDAY/WEEKEND_PH, name=JSON） |
| `DEFAULT_VIP_TIER` | Admin 设的默认 VIP tier（code=TIER_1/2/3, name=JSON） |
| `DEFAULT_MATRIX` | Admin 设的默认折扣矩阵（code=MATRIX_0/1/2/3, name=JSON） |
| `SCHEDULE_TEMPLATE` | 4个营业模板（code=EARLY_BIRD/REGULAR/NIGHT_MARKET/24H, name=JSON） |
| `MERCHANT_COUPON_SETTINGS` | 商家 coupon 设定（code=merchantId, name=JSON） |
| `PUBLIC_HOLIDAY` | 公共假日（code=YYYY-MM-DD） |

---

## 8. 折扣计算算法（src/lib/discount.ts）

### Step 1：判断当前场景
```ts
async function getCurrentScenario(merchantId, now):
  isPH  = await isPublicHoliday(now)  // 内存 Set，0 DB query
  dow   = now.getDay()                 // 0-6
  hour  = now.getHours()               // 0-23

  scheduleType = isPH || dow===0 || dow===6 ? 'WEEKEND_PH' : 'WEEKDAY'
  dayOfWeek    = isPH ? 99 : dow

  slot = await prisma.merchantSchedule.findUnique({
    where: { merchantId_scheduleType_dayOfWeek_hourSlot: { merchantId, scheduleType, dayOfWeek, hourSlot: hour } }
  })

  return slot?.scenarioType ?? null  // null = 未设定
```

### Step 2：查折扣矩阵
```ts
async function getDiscountPct(merchantId, scenario, vipTierId):
  row = await prisma.merchantDiscountMatrix.findUnique({
    where: { merchantId_vipTierId: { merchantId, vipTierId } }
  })
  if scenario === 'PEAK':   return row?.peakPct   ?? 0
  if scenario === 'NORMAL': return row?.normalPct ?? 0
  if scenario === 'QUIET':  return row?.quietPct  ?? 0
  return 0
```

### Step 3：主函数 resolveDiscount
```ts
async function resolveDiscount(merchantId, vipTierId, hasCoupon, couponPct, now, defaultDiscount):
  scenario = getCurrentScenario(merchantId, now)

  // CLOSED → reject scan
  if scenario === 'CLOSED':
    return { rejected: true, reason: 'STORE_CLOSED' }

  // 未设 schedule → fallback
  if (!scenario):
    if hasCoupon: return { discountPct: couponPct, source: 'COUPON' }
    if vipTierId: return { discountPct: defaultDiscount, source: 'SCENARIO_MATRIX' }
    return { discountPct: 0, source: 'NONE' }

  matrixPct = getDiscountPct(merchantId, scenario, vipTierId)

  // coupon 和矩阵取较高值（PEAK 时 coupon 不生效）
  if scenario === 'PEAK':
    discountPct = matrixPct  // coupon 在 PEAK 时不叠加
  else:
    discountPct = hasCoupon ? Math.max(couponPct, matrixPct) : matrixPct

  return { scenario, discountPct, source: hasCoupon && couponPct >= matrixPct ? 'COUPON' : 'SCENARIO_MATRIX' }
```

### Step 4：计算金额
```ts
function calculateAmounts(originalAmount, discountPct, sharerCommPct, platformFeePct):
  discountAmt    = originalAmount × discountPct / 100
  finalAmount    = originalAmount - discountAmt
  referralReward = discountPct > 0 ? originalAmount × sharerCommPct / 100 : 0
  serviceFee     = discountPct > 0 ? originalAmount × platformFeePct / 100 : 0
  merchantNet    = originalAmount - referralReward - serviceFee
```

---

## 9. Coupon 设定

Coupon 有自己的独立折扣率，不跟 VIP 矩阵走。

```ts
type CouponSettings = {
  discountPct:    number   // coupon 固定折扣%
  sharerCommPct:  number   // 分享者抽成%（of purchase amount）
  expiryDays:     number   // 有效天数
  platformFeePct: number   // 只读，来自 subscription plan
  isTransferable: boolean  // 是否可转让
}
```

存入 Lookup 表：`type='MERCHANT_COUPON_SETTINGS'`, `code=merchantId`

**Platform fee 推导**：plan code 含 'PRO' 或 'PREMIUM' = 1%，其余 = 5%

**Coupon vs 场景规则：**
- CLOSED 时段：coupon 不生效，reject scan
- PEAK 时段：coupon 不叠加，用 matrixPct
- NORMAL/QUIET：取 coupon 折扣和 VIP 矩阵折扣的较高值

---

## 10. Admin 默认值（/admin/dashboard/defaults）

新商家注册时 seed 的默认数据，Admin 可在此修改。

**三个 tab：**

| Tab | 功能 |
|---|---|
| Schedule template | 编辑默认周历（可 Load 4个模板，修改后保存为 DEFAULT_SCHEDULE） |
| VIP tiers | 编辑 Bronze/Silver/Gold 的名称和升级门槛 |
| Discount matrix | 编辑每个 tier × 场景的折扣% |

**Load template 下拉**（Admin 和 Merchant 端都有）：
- Early Bird / Regular / Night Market / 24 Hours
- 选后 load 进当前格子，可继续微调

---

## 11. Merchant 周历 UI（/merchant/dashboard/schedule）

**功能：**
- 点格子循环切换 PEAK → NORMAL → QUIET → CLOSED → PEAK
- Tab 切换 Weekday / Weekend & PH
- "Load template" 下拉（同 4 个模板）
- "Show discount %" toggle → 显示各 tier 在各时段的实际折扣值
- Tier 切换 pill（Non-VIP / Bronze / Silver / Gold）
- Fill all 按钮（全填某场景）
- Copy from weekday 按钮（weekend tab）
- 固定底部 Save bar

**颜色：**
```
PEAK:   bg=#EF4444, text=white（鲜红实色）
NORMAL: bg=#93C5FD, text=#1E3A5F（中蓝）
QUIET:  bg=#D1FAE5, text=#166534（极浅薄荷绿）
CLOSED: bg=gray-50, text=gray-400, 显示 —
```

---

## 12. Merchant VIP UI（/merchant/dashboard/vip）

**功能（用 Collapsible 组件）：**
- VIP Tiers section：编辑每个 tier 的 EN/ZH/BM 名称，minSpent，minVisits
- Discount Matrix section：可视化表格，每行有"Show schedule"按钮
  - 点击展开 Mini Schedule：显示该 tier 在各时段的折扣%（用同款颜色格子）
- 固定底部 Save bar

---

## 13. Merchant Coupon UI（/merchant/dashboard/coupon）

**功能（用 Collapsible 组件）：**
- Coupon discount：固定折扣%，旁边有"Show schedule"按钮
  - 展开 Mini Schedule：全部非 CLOSED 格子显示同一个固定折扣%
- Sharer commission：分享者抽成%
- Platform fee：只读（来自 plan）
- Coupon expiry：有效天数
- Allow transfer：开关
- 固定底部 Save bar

---

## 14. User 端显示逻辑（/pay 页面）

```
PEAK:   🔴 "Peak Hour · X% off"（或 "No discount"）
NORMAL: 🔵 "X% off for you"
QUIET:  🟢 "X% off for you now"（强调 now）
CLOSED: ⬜ "Store is closed · Opens at Xam"
未设定:  显示 VIP 默认折扣或纯 check-in
```

**getNextQuietSlot()** — 查今天剩余时段里最早的 QUIET 格子，给 user 引导。

---

## 15. 性能设计

```
isPublicHoliday()    → 内存 Set，0 DB query
getCurrentScenario() → 1 DB query（复合 index）
getDiscountPct()     → 1 DB query（unique index）
MerchantCustomer     → 1 DB query
$transaction         → 7 writes
────────────────────────────────
总计：3 reads + 7 writes per scan confirm
```

未来（500+ 商家后）→ Redis cache（TTL 1h，merchant 改设定时 invalidate）

---

## 16. 新商家注册 Seed 流程（待实现）

```ts
// 注册时读 Admin Defaults 并 seed
async function seedNewMerchant(merchantId: string) {
  // 1. 读 DEFAULT_SCHEDULE → 生成 MerchantSchedule rows
  // 2. 读 DEFAULT_VIP_TIER → 生成 MerchantVipTier rows
  // 3. 读 DEFAULT_MATRIX   → 生成 MerchantDiscountMatrix rows
  // 4. 读 DEFAULT_COUPON   → 生成 Lookup MERCHANT_COUPON_SETTINGS
}
```

如果 Admin Defaults 未设定，fallback 到 scheduleTemplates.ts 的 REGULAR 模板 + 默认矩阵值。
