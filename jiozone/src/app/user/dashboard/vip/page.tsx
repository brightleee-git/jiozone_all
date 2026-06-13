// src/app/user/dashboard/vip/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import { getUserTierConfigs, computeTierForSpend } from '@/lib/userTiers'
import UserVipClient, { type MerchantVipData } from './UserVipClient'

export default async function UserVipPage() {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any
  if (!token?.userId || token?.role !== 'USER') redirect('/user/login')
  const userId = token.userId as string

  const [user, tierConfigs, customers] = await Promise.all([
    prisma.user.findUnique({
      where:  { id: userId },
      select: { tier: true, totalSpent: true, couponSlots: true },
    }),
    getUserTierConfigs(),
    prisma.merchantCustomer.findMany({
      where:   { userId, visitCount: { gt: 0 } },
      orderBy: { totalSpent: 'desc' },
      include: {
        merchant: {
          select: {
            id:          true,
            slug:        true,
            storeName:   true,
            storeNameZh: true,
            storeNameMs: true,
            city:        true,
            photos: {
              where:  { type: 'LOGO' },
              take:   1,
              select: { url: true },
            },
            vipTiers: {
              where:   { isActive: true },
              orderBy: { tierLevel: 'asc' },
            },
          },
        },
      },
    }),
  ])

  if (!user) redirect('/user/login')

  const data: MerchantVipData[] = customers.map(c => {
    const totalSpent = Number(c.totalSpent)

    const tiers = c.merchant.vipTiers.map(vt => ({
      id:                vt.id,
      tierLevel:         vt.tierLevel,
      tierName:          vt.tierName,
      tierNameZh:        vt.tierNameZh,
      tierNameMs:        vt.tierNameMs,
      minSpent:          Number(vt.minSpent),
      minVisits:         vt.minVisits,
      couponDiscountPct: vt.couponDiscountPct,
      monthlyCouponQuota: vt.monthlyCouponQuota,
    }))

    // Highest tier whose thresholds are met
    let qualifiedLevel = 0
    for (const vt of tiers) {
      if (totalSpent >= vt.minSpent && c.visitCount >= vt.minVisits) {
        qualifiedLevel = vt.tierLevel
      }
    }

    const nextTier = tiers.find(vt => vt.tierLevel > qualifiedLevel) ?? null

    return {
      merchantId:  c.merchant.id,
      slug:        c.merchant.slug ?? '',
      storeName:   c.merchant.storeName,
      storeNameZh: c.merchant.storeNameZh,
      storeNameMs: c.merchant.storeNameMs,
      city:        c.merchant.city,
      logoUrl:     c.merchant.photos[0]?.url ?? null,
      totalSpent,
      visitCount:  c.visitCount,
      qualifiedLevel,
      nextTier,
      tiers,
    }
  })

  const globalSpent = Number(user.totalSpent)
  const sortedTiers = [...tierConfigs].sort((a, b) => a.minSpent - b.minSpent)
  const currentTierConfig = computeTierForSpend(globalSpent, sortedTiers)

  return (
    <UserVipClient
      merchants={data}
      portalTier={{
        currentTier: currentTierConfig.tier,
        totalSpent:  globalSpent,
        couponSlots: user.couponSlots,
        tiers:       sortedTiers,
      }}
    />
  )
}
