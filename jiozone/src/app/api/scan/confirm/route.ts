// src/app/api/scan/confirm/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk, apiError, validateBody } from '@/lib/apiHelper'
import { randomUUID } from 'crypto'
import { sendMerchantNotification } from '@/lib/notifications/send'
import { getUserTierConfigs, computeTierForSpend } from '@/lib/userTiers'
import type { UserTier } from '@prisma/client'

const schema = z.object({
  userId:   z.string().uuid(),
  amount:   z.number().positive('Amount must be positive'),
  scanType: z.enum(['COUPON', 'CHECKIN']).default('CHECKIN'),
  notes:    z.string().max(200).optional(),
})

export async function POST(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const merchant = await prisma.merchant.findUnique({
    where:  { id: auth.merchantId },
    select: { id: true, status: true, creditBalance: true, defaultDiscount: true },
  })
  if (!merchant || merchant.status !== 'ACTIVE') {
    return apiError('Merchant account not active', 403)
  }

  const user = await prisma.user.findUnique({
    where:  { id: body.userId },
    select: { id: true, name: true, tier: true, totalSpent: true, couponSlots: true },
  })
  if (!user) return apiError('User not found', 404)

  const scanCode = randomUUID()
  const amount   = body.amount

  // Recompute portal-level tier & coupon slots based on new global spend
  const tierConfigs    = await getUserTierConfigs()
  const newGlobalSpent = Number(user.totalSpent) + amount
  const newTierConfig  = computeTierForSpend(newGlobalSpent, tierConfigs)
  const newTier        = newTierConfig.tier as UserTier
  const newCouponSlots = Math.max(user.couponSlots, newTierConfig.slotCount)

  let discountPct    = 0
  let discountAmt    = 0
  let finalAmount    = amount
  let referralReward = 0
  let serviceFee     = 0

  if (body.scanType === 'COUPON') {
    const creditBal    = Number(merchant.creditBalance)
    const minRequired  = amount * 0.15
    if (creditBal < minRequired) return apiError('Insufficient promotion credits', 402)

    discountPct    = merchant.defaultDiscount ?? 10
    discountAmt    = +(amount * (discountPct / 100)).toFixed(2)
    finalAmount    = +(amount - discountAmt).toFixed(2)
    referralReward = +(amount * 0.10).toFixed(2)
    serviceFee     = +(amount * 0.05).toFixed(2)
  }

  const existingMc = await prisma.merchantCustomer.findUnique({
    where: { merchantId_userId: { merchantId: auth.merchantId, userId: body.userId } },
  })

  const newTotalSpent = (existingMc ? Number(existingMc.totalSpent) : 0) + amount
  const newVisitCount = (existingMc ? existingMc.visitCount : 0) + 1

  const vipTiers = await prisma.merchantVipTier.findMany({
    where:   { merchantId: auth.merchantId, isActive: true },
    orderBy: { minSpent: 'desc' },
  })

  let newVipTierId: string | null = existingMc?.vipTierId ?? null
  let isVip    = existingMc?.isVip ?? false
  let vipSince = existingMc?.vipSince ?? null

  for (const tier of vipTiers) {
    if (newTotalSpent >= Number(tier.minSpent) && newVisitCount >= tier.minVisits) {
      newVipTierId = tier.id
      if (!isVip) { isVip = true; vipSince = new Date() }
      break
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.create({
      data: {
        merchantId:     auth.merchantId,
        userId:         body.userId,
        amount,
        discountPct,
        discountAmt,
        finalAmount,
        originalAmount: amount,
        referralReward: referralReward > 0 ? referralReward : null,
        serviceFee:     serviceFee > 0 ? serviceFee : null,
        merchantNet:    amount - referralReward - serviceFee,
        scanType:       body.scanType,
        scanCode,
        notes:          body.notes,
        confirmedAt:    new Date(),
      },
    })

    const mc = await tx.merchantCustomer.upsert({
      where:  { merchantId_userId: { merchantId: auth.merchantId, userId: body.userId } },
      create: {
        merchantId: auth.merchantId,
        userId:     body.userId,
        visitCount: 1,
        totalSpent: amount,
        firstVisit: new Date(),
        lastVisit:  new Date(),
        isVip,
        vipSince,
        vipTierId:  newVipTierId,
      },
      update: {
        visitCount: newVisitCount,
        totalSpent: newTotalSpent,
        lastVisit:  new Date(),
        isVip,
        vipSince:   vipSince ?? undefined,
        vipTierId:  newVipTierId,
      },
    })

    await tx.user.update({
      where: { id: body.userId },
      data:  { totalSpent: { increment: amount }, tier: newTier, couponSlots: newCouponSlots },
    })

    if (body.scanType === 'COUPON') {
      await tx.merchant.update({
        where: { id: auth.merchantId },
        data:  { creditBalance: { decrement: referralReward + serviceFee } },
      })
      await tx.creditTransaction.createMany({
        data: [
          {
            merchantId:  auth.merchantId,
            userId:      body.userId,
            purchaseId:  purchase.id,
            type:        'SERVICE_FEE',
            amount:      serviceFee,
            description: `Service fee for purchase RM ${amount.toFixed(2)}`,
          },
          {
            merchantId:  auth.merchantId,
            userId:      body.userId,
            purchaseId:  purchase.id,
            type:        'REFERRAL_REWARD',
            amount:      referralReward,
            description: `Referral reward for purchase RM ${amount.toFixed(2)}`,
          },
        ],
      })
    }

    return { purchase, mc }
  })

  const vipTier = newVipTierId
    ? await prisma.merchantVipTier.findUnique({
        where:  { id: newVipTierId },
        select: { tierName: true, tierLevel: true, couponDiscountPct: true },
      })
    : null

  // Notify merchant OWNER/MANAGER (fire-and-forget)
  sendMerchantNotification(auth.merchantId, 'NEW_SCAN', {
    customerName: user.name ?? undefined,
    amount:       body.amount,
    discountPct:  discountPct > 0 ? discountPct : undefined,
  }).catch(() => {})

  return apiOk({
    success:  true,
    scanType: body.scanType,
    purchaseId: result.purchase.id,
    summary: { amount, discountPct, discountAmt, finalAmount, referralReward, serviceFee },
    customer: {
      visitCount:      result.mc.visitCount,
      totalSpent:      Number(result.mc.totalSpent),
      isVip:           result.mc.isVip,
      isFirstVisit:    !existingMc,
      vipTier:         vipTier ?? null,
      vipJustUnlocked: !existingMc?.isVip && isVip,
    },
  })
}
