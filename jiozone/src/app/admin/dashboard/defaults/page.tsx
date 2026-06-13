// src/app/admin/dashboard/defaults/page.tsx
// Server Component — fetch current defaults from Lookup table

import { prisma }        from '@/lib/prisma'
import DefaultsClient    from './DefaultsClient'
import { DEFAULT_USER_TIERS, type UserTierConfig as SharedUserTierConfig } from '@/lib/userTiers'

// ─── Types ────────────────────────────────────────────────

export type ScenarioType = 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED'

// hourSlot (0-23) → ScenarioType
export type ScheduleTemplate = Record<number, ScenarioType>

export type DefaultSchedule = {
  weekday: ScheduleTemplate
  weekend: ScheduleTemplate
}

export type DefaultVipTier = {
  tierLevel: number
  tierName:  string
  minSpent:  number
  minVisits: number
}

export type UserTierConfig = SharedUserTierConfig

// vipTierLevel (0 = non-VIP) → { peakPct, normalPct, quietPct }
export type MatrixRow = {
  tierLevel:  number
  tierName:   string
  peakPct:    number
  normalPct:  number
  quietPct:   number
}

export type SiteConfig = {
  couponCancelEnabled: boolean
}

// ─── Defaults ─────────────────────────────────────────────

const DEFAULT_SCHEDULE: DefaultSchedule = {
  weekday: {
    0:'CLOSED',1:'CLOSED',2:'CLOSED',3:'CLOSED',4:'CLOSED',5:'CLOSED',6:'CLOSED',
    7:'QUIET', 8:'QUIET', 9:'NORMAL',10:'NORMAL',11:'NORMAL',
    12:'PEAK', 13:'PEAK',
    14:'NORMAL',15:'NORMAL',16:'NORMAL',17:'NORMAL',
    18:'PEAK', 19:'PEAK', 20:'PEAK',
    21:'NORMAL',22:'CLOSED',23:'CLOSED',
  } as Record<number, ScenarioType>,
  weekend: {
    0:'CLOSED',1:'CLOSED',2:'CLOSED',3:'CLOSED',4:'CLOSED',5:'CLOSED',6:'CLOSED',7:'CLOSED',
    8:'QUIET', 9:'NORMAL',10:'NORMAL',
    11:'PEAK', 12:'PEAK', 13:'PEAK', 14:'PEAK',
    15:'NORMAL',16:'NORMAL',17:'NORMAL',
    18:'PEAK', 19:'PEAK', 20:'PEAK', 21:'PEAK',
    22:'NORMAL',23:'CLOSED',
  } as Record<number, ScenarioType>,
}

const DEFAULT_TIERS: DefaultVipTier[] = [
  { tierLevel: 1, tierName: 'Bronze', minSpent: 200,  minVisits: 5  },
  { tierLevel: 2, tierName: 'Silver', minSpent: 500,  minVisits: 15 },
  { tierLevel: 3, tierName: 'Gold',   minSpent: 1000, minVisits: 30 },
]


const DEFAULT_MATRIX: MatrixRow[] = [
  { tierLevel: 0, tierName: 'Non-VIP', peakPct: 0, normalPct: 0,  quietPct: 0  },
  { tierLevel: 1, tierName: 'Bronze',  peakPct: 0, normalPct: 5,  quietPct: 10 },
  { tierLevel: 2, tierName: 'Silver',  peakPct: 5, normalPct: 10, quietPct: 15 },
  { tierLevel: 3, tierName: 'Gold',    peakPct: 10,normalPct: 15, quietPct: 20 },
]

// ─── Page ─────────────────────────────────────────────────

export default async function DefaultsPage() {

  // Load saved Lookup rows
  const lookups = await prisma.lookup.findMany({
    where: { type: 'DEFAULT_SCHEDULE', country: 'MY', lang: 'en', isActive: true },
  })

  const wdLookup = lookups.find(l => l.code === 'WEEKDAY')
  const weLookup = lookups.find(l => l.code === 'WEEKEND_PH')

  // Parse saved schedule or fall back to hardcoded defaults
  let schedule: DefaultSchedule = DEFAULT_SCHEDULE
  try {
    if (wdLookup && weLookup) {
      schedule = {
        weekday: JSON.parse(wdLookup.name),
        weekend: JSON.parse(weLookup.name),
      }
    }
  } catch { /* keep defaults */ }

  // Load VIP tier defaults from Lookup
  const tierLookups = await prisma.lookup.findMany({
    where:   { type: 'DEFAULT_VIP_TIER', country: 'MY', lang: 'en', isActive: true },
    orderBy: { sortOrder: 'asc' },
  })

  let tiers: DefaultVipTier[] = DEFAULT_TIERS
  try {
    if (tierLookups.length > 0) {
      tiers = tierLookups.map(l => JSON.parse(l.name) as DefaultVipTier)
    }
  } catch { /* keep defaults */ }

  // Load matrix defaults from Lookup
  const matrixLookups = await prisma.lookup.findMany({
    where:   { type: 'DEFAULT_MATRIX', country: 'MY', lang: 'en', isActive: true },
    orderBy: { sortOrder: 'asc' },
  })

  let matrix: MatrixRow[] = DEFAULT_MATRIX
  try {
    if (matrixLookups.length > 0) {
      matrix = matrixLookups.map(l => JSON.parse(l.name) as MatrixRow)
    }
  } catch { /* keep defaults */ }

  // Load user tier config from Lookup
  const userTierLookups = await prisma.lookup.findMany({
    where:   { type: 'USER_TIER_CONFIG', country: 'MY', lang: 'en', isActive: true },
    orderBy: { sortOrder: 'asc' },
  })

  let userTiers: UserTierConfig[] = DEFAULT_USER_TIERS
  try {
    if (userTierLookups.length > 0) {
      userTiers = userTierLookups.map(l => JSON.parse(l.name) as UserTierConfig)
    }
  } catch { /* keep defaults */ }

  // Load site config feature flags
  const couponCancelFlag = await prisma.lookup.findFirst({
    where:  { type: 'SITE_CONFIG', code: 'COUPON_CANCEL' },
    select: { isActive: true },
  })
  const siteConfig: SiteConfig = {
    couponCancelEnabled: !couponCancelFlag || couponCancelFlag.isActive,  // default: enabled
  }

  return (
    <DefaultsClient
      schedule={schedule}
      tiers={tiers}
      matrix={matrix}
      userTiers={userTiers}
      siteConfig={siteConfig}
    />
  )
}
