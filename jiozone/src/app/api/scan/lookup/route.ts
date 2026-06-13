// src/app/api/scan/lookup/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk, apiError } from '@/lib/apiHelper'

export async function GET(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const userId = req.nextUrl.searchParams.get('userId')
  if (!userId) return apiError('userId required', 400)

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id:            true,
      name:          true,
      email:         true,
      tier:          true,
      totalSpent:    true,
      rewardsWallet: true,
      createdAt:     true,
    },
  })
  if (!user) return apiError('User not found', 404)

  const mc = await prisma.merchantCustomer.findUnique({
    where: {
      merchantId_userId: {
        merchantId: auth.merchantId,
        userId,
      },
    },
    include: { vipTier: true },
  })

  const vipTiers = await prisma.merchantVipTier.findMany({
    where:   { merchantId: auth.merchantId, isActive: true },
    orderBy: { minSpent: 'asc' },
  })

  const customerSpent = mc ? Number(mc.totalSpent) : 0
  let qualifiedTier = null
  for (const tier of vipTiers) {
    if (customerSpent >= Number(tier.minSpent) && mc && mc.visitCount >= tier.minVisits) {
      qualifiedTier = tier
    }
  }

  const nextTier = vipTiers.find(t => Number(t.minSpent) > customerSpent)

  return apiOk({
    user: {
      ...user,
      totalSpent:    Number(user.totalSpent),
      rewardsWallet: Number(user.rewardsWallet),
      createdAt:     user.createdAt.toISOString(),
    },
    merchantRelation: mc
      ? {
          visitCount: mc.visitCount,
          totalSpent: Number(mc.totalSpent),
          isVip:      mc.isVip,
          firstVisit: mc.firstVisit?.toISOString() ?? null,
          lastVisit:  mc.lastVisit?.toISOString() ?? null,
          vipTier:    mc.vipTier
            ? {
                id:               mc.vipTier.id,
                tierLevel:        mc.vipTier.tierLevel,
                tierName:         mc.vipTier.tierName,
                couponDiscountPct: mc.vipTier.couponDiscountPct,
              }
            : null,
        }
      : null,
    qualifiedTier: qualifiedTier
      ? {
          id:               qualifiedTier.id,
          tierLevel:        qualifiedTier.tierLevel,
          tierName:         qualifiedTier.tierName,
          couponDiscountPct: qualifiedTier.couponDiscountPct,
          minSpent:         Number(qualifiedTier.minSpent),
        }
      : null,
    nextTier: nextTier
      ? {
          tierName: nextTier.tierName,
          minSpent: Number(nextTier.minSpent),
          gap:      Number(nextTier.minSpent) - customerSpent,
        }
      : null,
    isFirstVisit: !mc,
  })
}
