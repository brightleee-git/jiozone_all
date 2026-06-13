// src/app/merchant/dashboard/coupon/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import CouponClient         from './CouponClient'
import type { ScenarioType } from '@prisma/client'

const WEEKDAY_DOW = [1, 2, 3, 4, 5]
const WEEKEND_DOW = [6, 0, 99]

export type CouponSettings = {
  peakPct:         number   // coupon discount % at peak
  normalPct:       number   // coupon discount % at normal
  quietPct:        number   // coupon discount % at quiet
  sharerPeakPct:   number   // sharer commission % at peak
  sharerNormalPct: number   // sharer commission % at normal
  sharerQuietPct:  number   // sharer commission % at quiet
  platformFeePct:  number   // read-only, derived from plan
}

export type SchedulePreview = {
  weekday: ScenarioType[][]
  weekend: ScenarioType[][]
}

export default async function CouponPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')
  const merchantId = (session.user as any).merchantId
  if (!merchantId)   redirect('/merchant/login')

  const [merchant, lookup, scheduleRows] = await Promise.all([
    prisma.merchant.findUnique({
      where:  { id: merchantId },
      select: { currentPlan: { select: { code: true } } },
    }),
    prisma.lookup.findFirst({
      where: { type: 'MERCHANT_COUPON_SETTINGS', code: merchantId, isActive: true },
    }),
    prisma.merchantSchedule.findMany({
      where:  { merchantId },
      select: { scheduleType: true, dayOfWeek: true, hourSlot: true, scenarioType: true },
    }),
  ])

  if (!merchant) redirect('/merchant/login')

  const planCode       = merchant.currentPlan?.code ?? ''
  const platformFeePct = planCode.includes('PRO') || planCode.includes('PREMIUM') ? 1 : 5

  let saved = {
    peakPct: 0, normalPct: 10, quietPct: 15,
    sharerPeakPct: 5, sharerNormalPct: 8, sharerQuietPct: 10,
  }
  if (lookup?.name) {
    try { saved = { ...saved, ...JSON.parse(lookup.name) } } catch {}
  }

  const settings: CouponSettings = { ...saved, platformFeePct }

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
    <CouponClient
      merchantId={merchantId}
      settings={settings}
      schedule={{ weekday, weekend }}
    />
  )
}
