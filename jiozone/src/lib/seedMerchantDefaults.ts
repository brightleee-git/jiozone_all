// Called inside the registration $transaction to populate a new merchant's
// schedule, VIP tiers, and discount matrix from Admin Defaults.
// Fallbacks ensure registration never fails even if Admin hasn't configured defaults.
import { Prisma, ScenarioType } from '@prisma/client'

type TxClient = Prisma.TransactionClient

const WEEKDAY_DAYS = [1, 2, 3, 4, 5]       // Mon–Fri
const WEEKEND_DAYS = [0, 6, 99]             // Sun, Sat, PH
const HOURS        = Array.from({ length: 24 }, (_, i) => i)

const FALLBACK_TIERS = [
  { tierLevel: 1, tierName: 'Bronze', tierNameZh: '铜牌', tierNameMs: 'Gangsa', minSpent: 200,  minVisits: 5  },
  { tierLevel: 2, tierName: 'Silver', tierNameZh: '银牌', tierNameMs: 'Perak',  minSpent: 500,  minVisits: 15 },
  { tierLevel: 3, tierName: 'Gold',   tierNameZh: '金牌', tierNameMs: 'Emas',   minSpent: 1000, minVisits: 30 },
]

const FALLBACK_MATRIX = [
  { peakPct: 0, normalPct: 0,  quietPct: 0  },  // non-VIP (index 0)
  { peakPct: 0, normalPct: 5,  quietPct: 8  },  // tier 1
  { peakPct: 0, normalPct: 8,  quietPct: 12 },  // tier 2
  { peakPct: 5, normalPct: 10, quietPct: 15 },  // tier 3
]

export interface MerchantSeedDefaults {
  scheduleLookups: { code: string; name: string }[]
  tierLookups:     { name: string }[]
  matrixLookups:   { name: string }[]
}

// ── Pre-fetch (call BEFORE starting the transaction) ──────────────────────────

export async function fetchMerchantSeedDefaults(tx: TxClient): Promise<MerchantSeedDefaults> {
  const scheduleLookups = await tx.lookup.findMany({
    where:   { type: 'DEFAULT_SCHEDULE', isActive: true },
    select:  { code: true, name: true },
  })
  const tierLookups = await tx.lookup.findMany({
    where:   { type: 'DEFAULT_VIP_TIER', isActive: true },
    orderBy: { sortOrder: 'asc' },
    select:  { name: true },
  })
  const matrixLookups = await tx.lookup.findMany({
    where:   { type: 'DEFAULT_MATRIX', isActive: true },
    orderBy: { sortOrder: 'asc' },
    select:  { name: true },
  })
  return { scheduleLookups, tierLookups, matrixLookups }
}

// ── Apply (call INSIDE the transaction, after merchant is created) ────────────

export async function applyMerchantSeedDefaults(
  tx: TxClient,
  merchantId: string,
  defaults: MerchantSeedDefaults,
): Promise<void> {
  await seedSchedule(tx, merchantId, defaults.scheduleLookups)
  await seedVipAndMatrix(tx, merchantId, defaults.tierLookups, defaults.matrixLookups)
}

// ── Schedule ──────────────────────────────────────────────────────────────────

async function seedSchedule(
  tx: TxClient,
  merchantId: string,
  lookups: { code: string; name: string }[],
) {
  const weekdayMap = parseHourMap(lookups.find(l => l.code === 'WEEKDAY')?.name)
  const weekendMap = parseHourMap(lookups.find(l => l.code === 'WEEKEND_PH')?.name)

  const rows: {
    merchantId:  string
    scheduleType: string
    dayOfWeek:   number
    hourSlot:    number
    scenarioType: ScenarioType
  }[] = []

  for (const day of WEEKDAY_DAYS) {
    for (const h of HOURS) {
      rows.push({ merchantId, scheduleType: 'WEEKDAY', dayOfWeek: day, hourSlot: h,
        scenarioType: toScenario(weekdayMap[String(h)]) })
    }
  }
  for (const day of WEEKEND_DAYS) {
    for (const h of HOURS) {
      rows.push({ merchantId, scheduleType: 'WEEKEND_PH', dayOfWeek: day, hourSlot: h,
        scenarioType: toScenario(weekendMap[String(h)]) })
    }
  }

  await tx.merchantSchedule.createMany({ data: rows })
}

// ── VIP Tiers + Discount Matrix ───────────────────────────────────────────────

async function seedVipAndMatrix(
  tx: TxClient,
  merchantId: string,
  tierLookups: { name: string }[],
  matrixLookups: { name: string }[],
) {
  const tiers = tierLookups.length > 0
    ? tierLookups.map((l, i) => ({ ...(FALLBACK_TIERS[i] ?? FALLBACK_TIERS[0]), ...parseJson(l.name) }))
    : [...FALLBACK_TIERS]

  const matrix = matrixLookups.length > 0
    ? matrixLookups.map((l, i) => ({ ...(FALLBACK_MATRIX[i] ?? FALLBACK_MATRIX[0]), ...parseJson(l.name) }))
    : [...FALLBACK_MATRIX]

  // Create VIP tiers sequentially (Prisma interactive tx requirement)
  const createdIds: string[] = []
  for (const t of tiers) {
    const created = await tx.merchantVipTier.create({
      data: {
        merchantId,
        tierLevel:  Number(t.tierLevel),
        tierName:   String(t.tierName),
        tierNameZh: t.tierNameZh ? String(t.tierNameZh) : null,
        tierNameMs: t.tierNameMs ? String(t.tierNameMs) : null,
        minSpent:   Number(t.minSpent),
        minVisits:  Number(t.minVisits),
        isActive:   true,
      },
      select: { id: true },
    })
    createdIds.push(created.id)
  }

  // Non-VIP row (vipTierId = null)
  const m0 = matrix[0] ?? FALLBACK_MATRIX[0]
  await tx.merchantDiscountMatrix.create({
    data: { merchantId, vipTierId: null,
      peakPct: Number(m0.peakPct), normalPct: Number(m0.normalPct), quietPct: Number(m0.quietPct) },
  })

  // VIP rows — one per tier
  for (let i = 0; i < createdIds.length; i++) {
    const m = matrix[i + 1] ?? FALLBACK_MATRIX[i + 1] ?? { peakPct: 0, normalPct: 0, quietPct: 0 }
    await tx.merchantDiscountMatrix.create({
      data: { merchantId, vipTierId: createdIds[i],
        peakPct: Number(m.peakPct), normalPct: Number(m.normalPct), quietPct: Number(m.quietPct) },
    })
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const VALID_SCENARIOS = new Set(['PEAK', 'NORMAL', 'QUIET', 'CLOSED'])

function toScenario(v: string | undefined): ScenarioType {
  return (v && VALID_SCENARIOS.has(v) ? v : 'NORMAL') as ScenarioType
}

function parseHourMap(json?: string): Record<string, string> {
  if (!json) return {}
  try { return JSON.parse(json) as Record<string, string> }
  catch { return {} }
}

function parseJson(json: string): Record<string, unknown> {
  try { return JSON.parse(json) as Record<string, unknown> }
  catch { return {} }
}
