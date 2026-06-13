// src/app/merchant/dashboard/schedule/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import ScheduleClient       from './ScheduleClient'
import type { ScenarioType } from '@prisma/client'

// dayOfWeek encoding
// WEEKDAY:    1=Mon 2=Tue 3=Wed 4=Thu 5=Fri
// WEEKEND_PH: 6=Sat 0=Sun 99=PH
const WEEKDAY_DOW = [1, 2, 3, 4, 5]
const WEEKEND_DOW = [6, 0, 99]

export type ScheduleGrid = {
  weekday: ScenarioType[][]   // [colIndex 0-4][hourSlot 0-23]
  weekend: ScenarioType[][]   // [colIndex 0-2][hourSlot 0-23]
}

export type TierDiscount = {
  id:       string | null   // null = non-VIP row
  name:     string
  peakPct:  number
  normalPct: number
  quietPct: number
}

export default async function SchedulePage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')
  const merchantId = (session.user as any).merchantId
  if (!merchantId)   redirect('/merchant/login')

  const [scheduleRows, matrixRows, vipTiers] = await Promise.all([
    prisma.merchantSchedule.findMany({
      where:  { merchantId },
      select: { scheduleType: true, dayOfWeek: true, hourSlot: true, scenarioType: true },
    }),
    prisma.merchantDiscountMatrix.findMany({
      where:  { merchantId },
      select: { vipTierId: true, peakPct: true, normalPct: true, quietPct: true },
    }),
    prisma.merchantVipTier.findMany({
      where:   { merchantId, isActive: true },
      select:  { id: true, tierName: true, tierLevel: true },
      orderBy: { tierLevel: 'asc' },
    }),
  ])

  // Build schedule grid (default NORMAL if no row found)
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

  // Build tier discount list (non-VIP first, then ascending tiers)
  const tierMap = new Map(vipTiers.map(t => [t.id, t.tierName]))
  const nonVipMatrix = matrixRows.find(m => m.vipTierId === null)

  const tiers: TierDiscount[] = [
    {
      id:        null,
      name:      'nonVip',   // translated client-side
      peakPct:   nonVipMatrix?.peakPct   ?? 0,
      normalPct: nonVipMatrix?.normalPct ?? 0,
      quietPct:  nonVipMatrix?.quietPct  ?? 0,
    },
    ...vipTiers.map(vt => {
      const m = matrixRows.find(r => r.vipTierId === vt.id)
      return {
        id:        vt.id,
        name:      vt.tierName,
        peakPct:   m?.peakPct   ?? 0,
        normalPct: m?.normalPct ?? 0,
        quietPct:  m?.quietPct  ?? 0,
      }
    }),
  ]

  return (
    <ScheduleClient
      merchantId={merchantId}
      schedule={{ weekday, weekend }}
      tiers={tiers}
    />
  )
}
