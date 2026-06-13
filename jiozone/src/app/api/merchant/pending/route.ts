// src/app/api/merchant/pending/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk } from '@/lib/apiHelper'
import { toMYT } from '@/lib/discount'

export async function GET(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  // Auto-expire stale scans
  await prisma.pendingScan.updateMany({
    where: {
      merchantId: auth.merchantId,
      status:     'PENDING',
      expiresAt:  { lt: new Date() },
    },
    data: { status: 'EXPIRED' },
  })

  const scans = await prisma.pendingScan.findMany({
    where:   { merchantId: auth.merchantId, status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    include: {
      user: {
        select: { id: true, name: true, email: true, tier: true, totalSpent: true },
      },
      coupon: {
        select: { id: true, discountPct: true, source: true, peakPct: true, normalPct: true, quietPct: true },
      },
    },
  })

  // Current scenario from schedule (same for all customers at this moment)
  const { dow, hour } = toMYT()  // MYT — Fly.io runs UTC, never use getHours() raw
  const scheduleSlot = await prisma.merchantSchedule.findFirst({
    where:  { merchantId: auth.merchantId, dayOfWeek: dow, hourSlot: hour },
    select: { scenarioType: true },
  })
  const currentScenario = (
    scheduleSlot && scheduleSlot.scenarioType !== 'CLOSED'
      ? scheduleSlot.scenarioType
      : null
  ) as 'PEAK' | 'NORMAL' | 'QUIET' | null

  const results = await Promise.all(scans.map(async (scan) => {
    const mc = await prisma.merchantCustomer.findUnique({
      where: { merchantId_userId: { merchantId: auth.merchantId, userId: scan.userId } },
      include: {
        vipTier: {
          select: { tierName: true, tierLevel: true, couponDiscountPct: true },
        },
      },
    })

    // Member discount matrix for this customer's tier (or non-VIP)
    const matrix = await prisma.merchantDiscountMatrix.findFirst({
      where:  { merchantId: auth.merchantId, vipTierId: mc?.vipTierId ?? null },
      select: { peakPct: true, normalPct: true, quietPct: true },
    })

    return {
      scanId:            scan.id,
      createdAt:         scan.createdAt.toISOString(),
      expiresAt:         scan.expiresAt.toISOString(),
      secondsLeft:       Math.max(0, Math.floor((scan.expiresAt.getTime() - Date.now()) / 1000)),
      isFirstVisit:      !mc,
      hasCoupon:         !!scan.couponId,
      couponId:          scan.couponId ?? null,
      couponDiscountPct: scan.coupon?.discountPct ?? null,
      // Coupon per-scenario snapshots
      couponPeakPct:     scan.coupon?.peakPct   ?? null,
      couponNormalPct:   scan.coupon?.normalPct ?? null,
      couponQuietPct:    scan.coupon?.quietPct  ?? null,
      // Member discount matrix for this customer
      memberPeakPct:     matrix?.peakPct   ?? 0,
      memberNormalPct:   matrix?.normalPct ?? 0,
      memberQuietPct:    matrix?.quietPct  ?? 0,
      // Current system scenario
      currentScenario,
      user: {
        id:         scan.user.id,
        name:       scan.user.name,
        email:      scan.user.email,
        tier:       scan.user.tier,
        totalSpent: Number(scan.user.totalSpent),
      },
      merchantRelation: mc ? {
        visitCount: mc.visitCount,
        totalSpent: Number(mc.totalSpent),
        isVip:      mc.isVip,
        lastVisit:  mc.lastVisit?.toISOString() ?? null,
        vipTier:    mc.vipTier ?? null,
      } : null,
    }
  }))

  return apiOk({ pending: results, count: results.length })
}
