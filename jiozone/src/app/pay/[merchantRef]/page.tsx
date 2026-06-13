// src/app/pay/[merchantRef]/page.tsx
import { getServerSession } from 'next-auth'
import { redirect, notFound } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import { resolveDiscount, getNextQuietSlot } from '@/lib/discount'
import PayClient from './PayClient'

interface Props {
  params: Promise<{ merchantRef: string }>
}

export default async function PayPage({ params }: Props) {
  const { merchantRef } = await params

  // ── Resolve merchant ─────────────────────────────────────
  const merchant = await prisma.merchant.findFirst({
    where: {
      OR: [{ id: merchantRef }, { slug: merchantRef }],
      status: 'ACTIVE',
    },
    select: {
      id:              true,
      storeName:       true,
      slug:            true,
      city:            true,
      defaultDiscount: true,
      photos: {
        where:  { type: 'LOGO' },
        take:   1,
        select: { url: true },
      },
    },
  })
  if (!merchant) return notFound()

  // ── Check user login ─────────────────────────────────────
  const session  = await getServerSession(authOptions)
  const sessUser = session?.user as any

  if (!sessUser?.userId || sessUser?.role !== 'USER') {
    redirect(`/user/login?callbackUrl=/pay/${merchantRef}`)
  }

  // ── Fetch user ───────────────────────────────────────────
  const user = await prisma.user.findUnique({
    where:  { id: sessUser.userId },
    select: { id: true, name: true, email: true, tier: true },
  })
  if (!user) redirect(`/user/login?callbackUrl=/pay/${merchantRef}`)

  // ── Parallel fetches ─────────────────────────────────────
  const [mc, couponsRaw, vipTiersRaw, nonVipMatrixRaw, scheduleRaw] = await Promise.all([

    // Customer relationship
    prisma.merchantCustomer.findUnique({
      where: { merchantId_userId: { merchantId: merchant.id, userId: sessUser.userId } },
      include: {
        vipTier: { select: { tierName: true, tierLevel: true, couponDiscountPct: true } },
      },
    }),

    // Active coupons for this merchant
    prisma.coupon.findMany({
      where: {
        merchantId: merchant.id,
        buyerId:    sessUser.userId,
        status:     'ACTIVE',
        expiresAt:  { gt: new Date() },
      },
      select: {
        id:          true,
        discountPct: true,
        expiresAt:   true,
        peakPct:     true,
        normalPct:   true,
        quietPct:    true,
      },
      orderBy: { expiresAt: 'asc' },
    }),

    // VIP tiers with discount matrix
    prisma.merchantVipTier.findMany({
      where:   { merchantId: merchant.id, isActive: true },
      orderBy: { tierLevel: 'asc' },
      select: {
        id:             true,
        tierLevel:      true,
        tierName:       true,
        minSpent:       true,
        minVisits:      true,
        discountMatrix: {
          where:  { merchantId: merchant.id },
          select: { peakPct: true, normalPct: true, quietPct: true },
          take:   1,
        },
      },
    }),

    // Non-VIP matrix row
    prisma.merchantDiscountMatrix.findFirst({
      where:  { merchantId: merchant.id, vipTierId: null },
      select: { peakPct: true, normalPct: true, quietPct: true },
    }),

    // Full schedule for ScheduleGrid
    prisma.merchantSchedule.findMany({
      where:  { merchantId: merchant.id },
      select: { dayOfWeek: true, hourSlot: true, scenarioType: true },
    }),
  ])

  // ── Resolve live discount ─────────────────────────────────
  const resolved = await resolveDiscount(
    merchant.id,
    mc?.vipTierId ?? null,
    false,
    0,
    new Date(),
    merchant.defaultDiscount,
  )

  // ── Next quiet slot ───────────────────────────────────────
  const nextQuiet = resolved.scenario !== 'QUIET'
    ? await getNextQuietSlot(merchant.id)
    : null

  return (
    <PayClient
      merchant={{
        id:        merchant.id,
        storeName: merchant.storeName,
        slug:      merchant.slug,
        city:      merchant.city,
        logoUrl:   merchant.photos[0]?.url ?? null,
      }}
      user={{
        id:    user!.id,
        name:  user!.name ?? '',
        email: user!.email ?? '',
        tier:  user!.tier,
      }}
      merchantRelation={mc ? {
        visitCount: mc.visitCount,
        totalSpent: Number(mc.totalSpent),
        isVip:      mc.isVip,
        vipTier:    mc.vipTier ?? null,
      } : null}
      discount={{
        scenario:       resolved.scenario,
        discountPct:    resolved.discountPct,
        discountSource: resolved.discountSource,
        hasSchedule:    resolved.hasSchedule,
        nextQuiet,
      }}
      coupons={couponsRaw.map(c => ({
        id:          c.id,
        discountPct: c.discountPct,
        expiresAt:   c.expiresAt.toISOString(),
        peakPct:     c.peakPct,
        normalPct:   c.normalPct,
        quietPct:    c.quietPct,
      }))}
      vipTiers={vipTiersRaw.map(t => ({
        id:        t.id,
        tierLevel: t.tierLevel,
        tierName:  t.tierName,
        minSpent:  Number(t.minSpent),
        minVisits: t.minVisits,
        peakPct:   t.discountMatrix[0]?.peakPct   ?? 0,
        normalPct: t.discountMatrix[0]?.normalPct ?? 0,
        quietPct:  t.discountMatrix[0]?.quietPct  ?? 0,
      }))}
      nonVipMatrix={{
        peakPct:   nonVipMatrixRaw?.peakPct   ?? 0,
        normalPct: nonVipMatrixRaw?.normalPct ?? 0,
        quietPct:  nonVipMatrixRaw?.quietPct  ?? 0,
      }}
      schedule={scheduleRaw.map(s => ({
        dayOfWeek:    s.dayOfWeek,
        hourSlot:     s.hourSlot,
        scenarioType: s.scenarioType,
      }))}
    />
  )
}
