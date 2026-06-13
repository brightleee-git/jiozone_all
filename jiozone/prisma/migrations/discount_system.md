# jio.zone — Discount System Design
# 时间段 × VIP × Coupon 折扣系统
# Last Updated: May 2026

---

## 1. 设计背景

### 为什么要做时段折扣？

餐饮行业有明显的峰谷问题：
- 旺市（Peak）：人满为患，不需要折扣吸客
- 淡市（Quiet）：空档期，愿意给大折扣换流量
- 市面方案（Groupon/Fave）问题：折扣写在 T&C fine print，用户到店才发现不能用，体验差

### jio.zone 的创新点

1. **用户进 `/pay` 页面时实时显示当前折扣** — 完全透明，没有"到店才发现"
2. **"Next quiet hour" 引导** — 旺市时显示"下午 2:30 有 30% off"，真正错峰
3. **可视化周历设定** — Merchant 点格子选场景，5分钟设好，无需懂技术
4. **VIP tier × 场景矩阵** — 不同 VIP 等级在不同时段享有不同折扣

---

## 2. 核心概念：三个场景

每个商家有三种场景，merchant 自己命名：

| 场景 | 默认含义 | 折扣策略 |
|---|---|---|
| 🔴 PEAK | 旺市（午市晚市周末）| 0% 或低折扣，不需要吸客 |
| 🟡 NORMAL | 正常时段 | VIP 基本折扣 10% |
| 🟢 QUIET | 淡市（下午茶、冷清时段）| 高折扣 20-30%，吸引顾客 |

---

## 3. 折扣矩阵（VIP tier × 场景）

核心设计：同一个 VIP 在不同时段享有不同折扣。

```
              PEAK    NORMAL    QUIET
无 VIP         0%      0%        0%     ← 非 VIP 顾客不享折扣
VIP 1 (≥RM50)  5%      5%       10%
VIP 2 (≥RM100) 10%    10%       15%
VIP 3 (≥RM200) 15%    15%       20%
```

Merchant 自己填这张表，每格一个数字。

---

## 4. 周历设计

### 两份周历

**平日周历（WEEKDAY）**：Mon-Fri 各 24 小时格子

```
         Mon  Tue  Wed  Thu  Fri
06-09    🟢   🟢   🟢   🟢   🟢
09-11    🟡   🟡   🟡   🟡   🟡
11-14    🔴   🔴   🔴   🔴   🔴  ← 午市 peak
14-17    🟢   🟢   🟢   🟢   🟢  ← 下午茶 quiet
17-19    🟡   🟡   🟡   🟡   🟡
19-22    🔴   🔴   🔴   🔴   🔴  ← 晚市 peak
22-24    🟡   🟡   🟡   🟡   🟡
```

**周末及假日周历（WEEKEND_PH）**：Sat / Sun / PH 各 24 小时

```
         Sat  Sun  PH
06-09    🟡   🟡   🟡
09-11    🔴   🔴   🔴
11-14    🔴   🔴   🔴
14-17    🔴   🔴   🔴  ← 周末下午也是 peak
17-19    🔴   🔴   🔴
19-22    🔴   🔴   🔴
22-24    🟡   🟡   🟡
```

**设计原则：**
- 点格子切换颜色（🔴/🟡/🟢），直觉操作
- 两份独立，因为餐饮周末逻辑与平日完全不同
- PH（公共假日）单独一列，可以单独调

---

## 5. 假日处理

### 数据来源
- 免费 Malaysia PH API：`https://sabah-holiday.dydxsoft.my/api/johor/2026.json`
- 每年年初 Admin 后台一键 sync 进 `Lookup` 表
- `type = 'PUBLIC_HOLIDAY'`, `code = 'YYYY-MM-DD'`, `country = 'MY'`

### 查询方式（内存 Set，O(1)）
```ts
// 服务器启动时加载，常驻内存
let PH_SET: Set<string> | null = null

async function isPublicHoliday(date: Date): Promise<boolean> {
  if (!PH_SET) {
    const holidays = await prisma.lookup.findMany({
      where: { type: 'PUBLIC_HOLIDAY', country: 'MY', isActive: true },
      select: { code: true },
    })
    PH_SET = new Set(holidays.map(h => h.code))
  }
  return PH_SET.has(date.toISOString().split('T')[0])
}

// Admin 更新假日后调用
function clearPHCache() { PH_SET = null }
```

---

## 6. DB 表结构

### MerchantScenario
```prisma
model MerchantScenario {
  id           String       @id @default(uuid())
  merchantId   String       @map("merchant_id")
  scenarioType ScenarioType @map("scenario_type")  // PEAK | NORMAL | QUIET
  label        String?      // 可选自定义名称
  isActive     Boolean      @default(true)
  
  @@unique([merchantId, scenarioType])
  @@map("merchant_scenarios")
}
```

### MerchantSchedule
```prisma
model MerchantSchedule {
  id           String       @id @default(uuid())
  merchantId   String       @map("merchant_id")
  scheduleType String       @map("schedule_type") // 'WEEKDAY' | 'WEEKEND_PH'
  dayOfWeek    Int          @map("day_of_week")
  // WEEKDAY:    1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri
  // WEEKEND_PH: 6=Sat, 0=Sun, 99=PH
  hourSlot     Int          @map("hour_slot")     // 0-23
  scenarioType ScenarioType @map("scenario_type")
  
  @@unique([merchantId, scheduleType, dayOfWeek, hourSlot])
  @@index([merchantId, scheduleType, dayOfWeek, hourSlot])  // 核心 index
  @@map("merchant_schedule")
}
```

**每行 = 1小时的场景。** 查询极快：`WHERE merchant_id=X AND schedule_type=Y AND day_of_week=Z AND hour_slot=H`

### MerchantDiscountMatrix
```prisma
model MerchantDiscountMatrix {
  id         String  @id @default(uuid())
  merchantId String  @map("merchant_id")
  vipTierId  String? @map("vip_tier_id")  // null = 非 VIP 顾客

  peakPct    Int @default(0) @map("peak_pct")    // PEAK 场景折扣%
  normalPct  Int @default(0) @map("normal_pct")  // NORMAL 场景折扣%
  quietPct   Int @default(0) @map("quiet_pct")   // QUIET 场景折扣%

  @@unique([merchantId, vipTierId])
  @@index([merchantId, vipTierId])
  @@map("merchant_discount_matrix")
}
```

### Purchase（新增字段）
```prisma
model Purchase {
  // ... 原有字段 ...

  // v8 新增 — 折扣来源追踪（报表用）
  scenarioType     ScenarioType?  // 当时的场景
  discountSource   DiscountSource // SCENARIO_MATRIX | COUPON | NONE
  vipTierId        String?        // 顾客当时的 VIP tier（快照）
  isOverride       Boolean        // Merchant 是否手动改了场景
  originalScenario ScenarioType?  // 系统原本判断的场景（override 前）

  // v10 新增 — 审计快照（对账、争议处理）
  // sharerCommPct    : 从 coupon.sharerCommPct 复制（买家领 coupon 时锁定）
  //                    check-in scan 没有 coupon 时为 null
  // platformFeePct   : confirm 时实时取（跟商家当前 plan 走）
  // merchantPackageCode : confirm 时的 plan code（如 "FREE_TRIAL", "STANDARD"）
  sharerCommPct       Decimal?  // e.g. 8.50 (Bronze sharer)
  platformFeePct      Decimal?  // e.g. 5.00 (STANDARD plan)
  merchantPackageCode String?   // e.g. "STANDARD"
}
```

### Enums
```prisma
enum ScenarioType {
  PEAK
  NORMAL
  QUIET
}

enum DiscountSource {
  SCENARIO_MATRIX  // 来自 VIP tier × 场景矩阵
  COUPON           // 来自 coupon
  NONE             // 纯 check-in，无折扣
}
```

---

## 7. 折扣计算算法

### 核心文件：`src/lib/discount.ts`

### Step 1：判断当前场景
```ts
async function getCurrentScenario(merchantId, now):
  isPH = isPublicHoliday(now)          // 内存 Set，0 query
  dow  = now.getDay()                   // 0-6
  hour = now.getHours()                 // 0-23

  if isPH:
    scheduleType = 'WEEKEND_PH', dayOfWeek = 99
  elif dow == 0 or dow == 6:
    scheduleType = 'WEEKEND_PH', dayOfWeek = dow
  else:
    scheduleType = 'WEEKDAY', dayOfWeek = dow

  query MerchantSchedule:
    WHERE merchantId = X
    AND scheduleType = Y
    AND dayOfWeek = Z
    AND hourSlot = hour

  return slot.scenarioType  // PEAK | NORMAL | QUIET | null
```

### Step 2：查折扣矩阵
```ts
async function getDiscountPct(merchantId, scenario, vipTierId):
  query MerchantDiscountMatrix:
    WHERE merchantId = X AND vipTierId = Y

  switch scenario:
    PEAK:   return row.peakPct
    NORMAL: return row.normalPct
    QUIET:  return row.quietPct
```

### Step 3：主函数 resolveDiscount
```ts
async function resolveDiscount(
  merchantId, vipTierId, hasCoupon, couponPct, now, defaultDiscount
):
  scenario = getCurrentScenario(merchantId, now)

  // 没有设 schedule → fallback
  if (!scenario):
    if hasCoupon: return { discountPct: couponPct, source: COUPON }
    if vipTierId: return { discountPct: defaultDiscount, source: SCENARIO_MATRIX }
    return { discountPct: 0, source: NONE }

  matrixPct = getDiscountPct(merchantId, scenario, vipTierId)

  // PEAK 时折扣强制为 0（无论 coupon 或 VIP）
  if scenario == PEAK:
    return { discountPct: 0, source: NONE }

  // 取 coupon 和矩阵折扣的较高值
  discountPct = hasCoupon ? max(couponPct, matrixPct) : matrixPct

  return { scenario, discountPct, source: ... }
```

### Step 4：计算金额
```ts
function calculateAmounts(originalAmount, discountPct):
  discountAmt    = originalAmount × discountPct / 100
  finalAmount    = originalAmount - discountAmt
  referralReward = discountPct > 0 ? originalAmount × 0.10 : 0  // → sharer
  serviceFee     = discountPct > 0 ? originalAmount × 0.05 : 0  // → platform
  merchantNet    = originalAmount - referralReward - serviceFee
```

---

## 8. Coupon 与场景的关系

**设计决定：Coupon 服从场景规则**

```
PEAK 时段：
  → 无论有没有 coupon，折扣 = 0%
  → User 在 /pay 页面看到 "Peak hour · No discount"
  → Coupon 不失效，只是这个时段不生效

NORMAL / QUIET 时段：
  → 取 coupon 折扣 和 VIP 矩阵折扣 的较高值
  → 例：coupon 15%, VIP QUIET 矩阵 20% → 给 20%

无 VIP，有 coupon：
  → 只用 coupon 折扣率
```

**原则：对顾客取最优，对商家在 PEAK 时保护利润。**

---

## 9. Merchant Override

Merchant confirm 时可以手动改场景（特殊情况用）：

```
系统判断：QUIET（现在是淡市，30% off）
Merchant 觉得今天其实很忙：
→ 点选 NORMAL（10% off）
→ isOverride = true
→ originalScenario = 'QUIET'
→ scenarioType = 'NORMAL'
```

**Purchase 记录两个值：** 实际用的场景 + 系统原本判断的场景，方便报表分析 merchant 的 override 行为。

---

## 10. 性能设计

### 查询路径（每次 confirm）
```
isPublicHoliday()     → 内存 Set，0 DB query，纳秒级
getCurrentScenario()  → 1 DB query（复合 index 命中，微秒级）
getDiscountPct()      → 1 DB query（unique index 命中，微秒级）
MerchantCustomer      → 1 DB query（unique index 命中）
$transaction          → 7 writes
────────────────────────────────
总计：3 reads + 7 writes
```

### 未来优化（500+ 商家后）
```
getCurrentScenario + getDiscountPct
→ Redis cache，key = merchant:{id}:config
→ TTL 1小时
→ Merchant 改设定时 invalidate
→ 0 DB queries（cache hit）
```

### 并发能力
```
单商家：Merchant 一双手，串行核销，无并发问题
平台级：100家店同时旺市 = ~100 TPS
Supabase Pro：500-1000 TPS → 绰绰有余

瓶颈：credit_balance 同一行更新（行锁）
→ 同一家店 1分钟内极少超过 5 人同时 confirm
→ 现阶段无需处理
```

---

## 11. User 端显示逻辑

### Store page（入口）
永远显示最大可能折扣，吸引用户进来：
```
"Up to 40% OFF"   ← 取所有场景中最高的 quietPct
```
不是"有没有折扣"，而是"你能不能拿到这个折扣"。
用户进去才看到当前时段的实际情况。

### /pay 页面场景 banner（最显眼位置）

```
PEAK 时段：
  🔴 红色 banner
  "Peak Hour · No discount now"
  "Come back at 2:30 PM for discounts"   ← getNextQuietSlot()

NORMAL 时段：
  🔵 蓝色 banner
  "10% off for you"（大字）
  "Better deal at 2:30 PM"

QUIET 时段（无限时）：
  🟢 绿色 banner
  "30% OFF now"（特大字）   ← 强调"now"

QUIET 时段（有限时 promoEndsAt）：
  🟢 绿色 banner + 🔥 火焰图标
  "30% OFF"（特大字）
  "Limited Time · Ends in 1:23:45"   ← countdown

无 schedule 设定：
  显示 VIP 默认折扣或纯 check-in
```

### getNextQuietSlot()
查今天剩余时间里最早的 QUIET 格子，给 user 引导"什么时候来有折扣"。

---

## 11b. 限时促销（Limited-Time Promo）

### 设计原则
- 不是商家主动设的功能，而是**系统检测高折扣时触发提示**
- 商家选择要不要加限时，加了就显示 countdown
- 已领取的 coupon 不受影响（快照原则）

### 触发条件
```
quietPct >= PROMO_SUGGEST_THRESHOLD（默认 40%，Admin 可改 Lookup）
→ Merchant dashboard 提示：
  "Your Quiet Hour discount is 40%. Add a limited-time countdown?"
→ 商家选 Yes → 设 promoEndsAt（今天几点）
→ 商家选 No → 正常显示，不加 countdown
```

### Schema（MerchantSchedule 新增）
```prisma
promoEndsAt  DateTime?   // null = 永久；有值 = 限时
```

### 限时结束后的行为
```
promoEndsAt 已过：
  → 新生成的 coupon 用正常折扣（QUIET 矩阵值）
  → 已发出的 coupon：discountPct 已快照，不受影响 ✅
  → Store page countdown 消失
  → promoEndsAt 可保留（历史记录），或由系统定时清除
```

### 阈值配置
```
Lookup: type='SYSTEM_CONFIG', code='PROMO_SUGGEST_THRESHOLD', name='40'
→ Admin 后台可改，不需动代码
```



## 12. 报表价值

Purchase 记录了完整的折扣来源，方便以后做报表：

```
本月分析：
────────────────────────────────────────
Peak   时段收入：RM 12,000  (60%) → 0% 折扣
Normal 时段收入：RM  6,000  (30%) → 平均 10% 折扣
Quiet  时段收入：RM  2,000  (10%) → 平均 25% 折扣

折扣总成本：RM 1,100
Quiet 时段较上月：+35%（折扣确实带来流量）

Override 次数：8次
  QUIET → NORMAL: 5次（merchant 觉得淡市没那么淡）
  PEAK  → NORMAL: 3次（给特殊顾客）
────────────────────────────────────────
```

---

## 13. Phase 2 待做 UI

### VIP Tier 设定
- Merchant dashboard → Settings → VIP Tiers
- 设 tierName, minSpent, minVisits
- 最多 3 个 tier

### 折扣矩阵设定
- 可视化表格（行 = VIP tier，列 = PEAK/NORMAL/QUIET）
- 点格子直接改数字

### 周历设定
- 两份周历（WEEKDAY / WEEKEND_PH）
- 点格子切换 🔴/🟡/🟢

### Admin 同步 PH
- 一键从 `https://sabah-holiday.dydxsoft.my/api/johor/{year}.json` 拉数据
- 写入 Lookup 表
- 调用 `clearPHCache()`

---

## 14. 数据初始化

新 merchant 注册后，seed 默认数据：

```sql
-- 3个场景（空的，没有折扣矩阵）
INSERT INTO merchant_scenarios (merchant_id, scenario_type, label)
VALUES
  ('{id}', 'PEAK',   'Peak Hours'),
  ('{id}', 'NORMAL', 'Normal Hours'),
  ('{id}', 'QUIET',  'Quiet Hours');

-- 非 VIP 矩阵行（0% for all scenarios）
INSERT INTO merchant_discount_matrix (merchant_id, vip_tier_id, peak_pct, normal_pct, quiet_pct)
VALUES ('{id}', NULL, 0, 0, 0);

-- 周历默认全 NORMAL（merchant 之后自己调）
-- 7天 × 24小时 = 168行，批量 insert
```

没有周历设定时，`resolveDiscount()` fallback 到 `merchant.defaultDiscount`（VIP 默认折扣）。
