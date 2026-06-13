// src/app/merchant/dashboard/vip/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import VipClient            from './VipClient'
import type { ScenarioType } from '@prisma/client'

export type VipTierRow = {
  id:        string
  tierLevel: number
  tierName:  string
  tierNameZh: string
  tierNameMs: string
  minSpent:  number
  minVisits: number
}

export type MatrixRow = {
  vipTierId:  string | null   // null = non-VIP
  tierLevel:  number          // 0 = non-VIP
  tierName:   string
  peakPct:    number
  normalPct:  number
  quietPct:   number
}

// schedule[col][hour] = ScenarioType — for the mini preview grid
export type SchedulePreview = {
  weekday: ScenarioType[][]   // [col 0-4][hour 0-23]
  weekend: ScenarioType[][]   // [col 0-2][hour 0-23]
}

const WEEKDAY_DOW = [1, 2, 3, 4, 5]
const WEEKEND_DOW = [6, 0, 99]

export default async function VipPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')
  const merchantId = (session.user as any).merchantId
  if (!merchantId)   redirect('/merchant/login')

  const [tiers, matrixRows, scheduleRows] = await Promise.all([
    prisma.merchantVipTier.findMany({
      where:   { merchantId, isActive: true },
      orderBy: { tierLevel: 'asc' },
    }),
    prisma.merchantDiscountMatrix.findMany({
      where: { merchantId },
    }),
    prisma.merchantSchedule.findMany({
      where:  { merchantId },
      select: { scheduleType: true, dayOfWeek: true, hourSlot: true, scenarioType: true },
    }),
  ])

  // Build VIP tier rows
  const vipTiers: VipTierRow[] = tiers.map(t => ({
    id:         t.id,
    tierLevel:  t.tierLevel,
    tierName:   t.tierName,
    tierNameZh: t.tierNameZh ?? '',
    tierNameMs: t.tierNameMs ?? '',
    minSpent:   Number(t.minSpent),
    minVisits:  t.minVisits,
  }))

  // Build matrix (non-VIP first, then tiers)
  const nonVipMatrix = matrixRows.find(m => m.vipTierId === null)
  const matrix: MatrixRow[] = [
    {
      vipTierId: null,
      tierLevel: 0,
      tierName:  'nonVip',   // translated client-side
      peakPct:   nonVipMatrix?.peakPct   ?? 0,
      normalPct: nonVipMatrix?.normalPct ?? 0,
      quietPct:  nonVipMatrix?.quietPct  ?? 0,
    },
    ...tiers.map(t => {
      const m = matrixRows.find(r => r.vipTierId === t.id)
      return {
        vipTierId: t.id,
        tierLevel: t.tierLevel,
        tierName:  t.tierName,
        peakPct:   m?.peakPct   ?? 0,
        normalPct: m?.normalPct ?? 0,
        quietPct:  m?.quietPct  ?? 0,
      }
    }),
  ]

  // Build schedule preview grid
  const weekday: ScenarioType[][] = WEEKDAY_DOW.map(() => Array(24).fill('NORMAL' as ScenarioType))
  const weekend: ScenarioType[][] = WEEKEND_DOW.map(() => Array(24).fill('NORMAL' as ScenarioType))
  for (const row of scheduleRows) {
    if (row.scheduleType === 'WEEKDAY') {
      const ci = WEEKDAY_DOW.indexOf(row.dayOfWeek)
      if (ci >= 0) weekday[ci][row.hourSlot] = row.scenarioType
    } else {
      const ci = WEEKEND_DOW.indexOf(row.dayOfWeek)
      if (ci >= 0) weekend[ci][row.hourSlot] = row.scenarioType
    }
  }

  return (
    <VipClient
      merchantId={merchantId}
      vipTiers={vipTiers}
      matrix={matrix}
      schedule={{ weekday, weekend }}
    />
  )
}
