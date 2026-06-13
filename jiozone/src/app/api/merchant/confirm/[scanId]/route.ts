// src/app/api/merchant/confirm/[scanId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk, apiError, validateBody } from '@/lib/apiHelper'
import { resolveDiscount, calculateAmounts } from '@/lib/discount'
import { randomUUID } from 'crypto'
import { sendNotification, sendMerchantNotification } from '@/lib/notifications/send'
import { getUserTierConfigs, computeTierForSpend } from '@/lib/userTiers'
import type { UserTier } from '@prisma/client'

const schema = z.object({
  amount:           z.number().positive('Amount must be positive'),
  // Merchant can override scenario — null means use system-determined
  overrideScenario: z.enum(['PEAK', 'NORMAL', 'QUIET']).optional(),
  notes:            z.string().max(200).optional(),
})

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scanId: string }> }
) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const { scanId } = await params

  // ── Fetch pending scan ──────────────────────────────────
  const scan = await prisma.pendingScan.findUnique({
    where: { id: scanId },
    select: {
      id:         true,
      merchantId: true,
      userId:     true,
      couponId:   true,
      status:     true,
      expiresAt:  true,
      user: { select: { name: true, tier: true, totalSpent: true, couponSlots: true } },
      coupon: {
        select: { discountPct: true, status: true, sharerId: true },
      },
    },
  })

  if (!scan)                               return apiError('Scan not found', 404)
  if (scan.merchantId !== auth.merchantId) return apiError('Unauthorized', 403)
  if (scan.status !== 'PENDING')           return apiError('Scan is no longer pending', 400)
  if (new Date() > scan.expiresAt) {
    await prisma.pendingScan.update({ where: { id: scanId }, data: { status: 'EXPIRED' } })
    return apiError('Scan has expired', 410)
  }
  // Guard: coupon already redeemed in a previous session (unique constraint on coupon_id)
  if (scan.coupon?.status === 'USED') {
    await prisma.pendingScan.update({ where: { id: scanId }, data: { status: 'EXPIRED' } })
    return apiError('Coupon already redeemed', 409)
  }

  // ── Fetch merchant ───────────────────────────────────────
  const merchant = await prisma.merchant.findUnique({
    where:  { id: auth.merchantId },
    select: { status: true, creditBalance: true, defaultDiscount: true, storeName: true },
  })
  if (!merchant || merchant.status !== 'ACTIVE') {
    return apiError('Merchant not active', 403)
  }

  // ── Fetch customer VIP tier ──────────────────────────────
  const mc = await prisma.merchantCustomer.findUnique({
    where: {
      merchantId_userId: { merchantId: auth.merchantId, userId: scan.userId },
    },
    select: {
      visitCount: true,
      totalSpent: true,
      isVip:      true,
      vipTierId:  true,
    },
  })

  // ── Resolve discount ─────────────────────────────────────
  const now       = new Date()
  const resolved  = await resolveDiscount(
    auth.merchantId,
    mc?.vipTierId ?? null,
    !!scan.couponId,
    scan.coupon?.discountPct ?? 0,
    now,
    merchant.defaultDiscount,
  )

  // Merchant override scenario
  const systemScenario   = resolved.scenario
  const effectiveScenario = body.overrideScenario ?? systemScenario
  const isOverride       = !!body.overrideScenario && body.overrideScenario !== systemScenario

  // If override, recalculate discount for overridden scenario
  let finalDiscountPct = resolved.discountPct
  if (isOverride && effectiveScenario && mc?.vipTierId) {
    const { getDiscountPct } = await import('@/lib/discount')
    finalDiscountPct = await getDiscountPct(auth.merchantId, effectiveScenario, mc.vipTierId)
  }

  // ── Calculate amounts ────────────────────────────────────
  const amounts = calculateAmounts(body.amount, finalDiscountPct)

  // Credit check if discount applied
  if (finalDiscountPct > 0) {
    const creditBal  = Number(merchant.creditBalance)
    const needed     = amounts.referralReward + amounts.serviceFee
    if (creditBal < needed) {
      return apiError('Insufficient promotion credits', 402)
    }
  }

  // ── VIP tier upgrade check ───────────────────────────────
  const newTotalSpent = (mc ? Number(mc.totalSpent) : 0) + body.amount
  const newVisitCount = (mc ? mc.visitCount : 0) + 1

  const vipTiers = await prisma.merchantVipTier.findMany({
    where:   { merchantId: auth.merchantId, isActive: true },
    orderBy: { minSpent: 'desc' },
  })

  let newVipTierId: string | null = mc?.vipTierId ?? null
  let isVip    = mc?.isVip ?? false
  let vipSince = null

  for (const tier of vipTiers) {
    if (newTotalSpent >= Number(tier.minSpent) && newVisitCount >= tier.minVisits) {
      newVipTierId = tier.id
      if (!isVip) { isVip = true; vipSince = new Date() }
      break
    }
  }

  // ── Portal-level tier & coupon slot recalculation ────────
  const tierConfigs    = await getUserTierConfigs()
  const newGlobalSpent = Number(scan.user.totalSpent) + body.amount
  const newTierConfig  = computeTierForSpend(newGlobalSpent, tierConfigs)
  const newTier        = newTierConfig.tier as UserTier
  const newCouponSlots = Math.max(scan.user.couponSlots, newTierConfig.slotCount)

  // ── Transaction ──────────────────────────────────────────
  const result = await prisma.$transaction(async (tx) => {
    // 1. Mark coupon as USED — updateMany with status guard to handle race conditions
    if (scan.couponId) {
      const updated = await tx.coupon.updateMany({
        where: { id: scan.couponId, status: { not: 'USED' } },
        data:  { status: 'USED', usedAt: now },
      })
      if (updated.count === 0) throw new Error('Coupon already redeemed')
    }

    // 2. Create Purchase
    const purchase = await tx.purchase.create({
      data: {
        merchantId:      auth.merchantId,
        userId:          scan.userId,
        couponId:        scan.couponId ?? null,
        amount:          amounts.originalAmount,
        discountPct:     amounts.discountPct,
        discountAmt:     amounts.discountAmt,
        finalAmount:     amounts.finalAmount,
        originalAmount:  amounts.originalAmount,
        referralReward:  amounts.referralReward > 0 ? amounts.referralReward : null,
        serviceFee:      amounts.serviceFee > 0 ? amounts.serviceFee : null,
        merchantNet:     amounts.merchantNet,
        scanType:        finalDiscountPct > 0 ? 'COUPON' : 'CHECKIN',
        scanCode:        randomUUID(),
        notes:           body.notes,
        confirmedAt:     now,
        confirmedBy:     auth.merchantUserId,
        // v8 scenario fields
        scenarioType:     effectiveScenario as any ?? null,
        discountSource:   resolved.discountSource as any,
        vipTierId:        mc?.vipTierId ?? null,
        isOverride,
        originalScenario: isOverride ? systemScenario as any : null,
      },
    })

    // 3. Update pending scan
    await tx.pendingScan.update({
      where: { id: scanId },
      data: {
        status:      'CONFIRMED',
        amount:      body.amount,
        purchaseId:  purchase.id,
        confirmedAt: now,
      },
    })

    // 4. Upsert MerchantCustomer
    const updatedMc = await tx.merchantCustomer.upsert({
      where:  { merchantId_userId: { merchantId: auth.merchantId, userId: scan.userId } },
      create: {
        merchantId: auth.merchantId,
        userId:     scan.userId,
        visitCount: 1,
        totalSpent: body.amount,
        firstVisit: now,
        lastVisit:  now,
        isVip,
        vipSince,
        vipTierId:  newVipTierId,
      },
      update: {
        visitCount: newVisitCount,
        totalSpent: newTotalSpent,
        lastVisit:  now,
        isVip,
        vipSince:   vipSince ?? undefined,
        vipTierId:  newVipTierId,
      },
    })

    // 5. Update user total spent, portal tier & coupon slots
    await tx.user.update({
      where: { id: scan.userId },
      data:  { totalSpent: { increment: body.amount }, tier: newTier, couponSlots: newCouponSlots },
    })

    // 6. Deduct credit pool if discount applied
    if (amounts.discountPct > 0) {
      await tx.merchant.update({
        where: { id: auth.merchantId },
        data:  { creditBalance: { decrement: amounts.referralReward + amounts.serviceFee } },
      })
      await tx.creditTransaction.createMany({
        data: [
          {
            merchantId:  auth.merchantId,
            userId:      scan.userId,
            purchaseId:  purchase.id,
            type:        'SERVICE_FEE',
            amount:      amounts.serviceFee,
            description: `Service fee · RM ${body.amount.toFixed(2)} · ${effectiveScenario ?? 'NO_SCHEDULE'}`,
          },
          {
            merchantId:  auth.merchantId,
            userId:      scan.userId,
            purchaseId:  purchase.id,
            type:        'REFERRAL_REWARD',
            amount:      amounts.referralReward,
            description: `Referral reward · RM ${body.amount.toFixed(2)} · ${effectiveScenario ?? 'NO_SCHEDULE'}`,
          },
        ],
      })
    }

    // 7. Credit sharer's rewards wallet (fire only when coupon referral reward applies)
    if (scan.couponId && scan.coupon?.sharerId && amounts.referralReward > 0) {
      await tx.user.update({
        where: { id: scan.coupon.sharerId },
        data:  { rewardsWallet: { increment: amounts.referralReward } },
      })
      await tx.creditTransaction.create({
        data: {
          userId:      scan.coupon.sharerId,
          merchantId:  auth.merchantId,
          purchaseId:  purchase.id,
          type:        'REFERRAL_EARNED',
          amount:      amounts.referralReward,
          description: `Referral from RM ${body.amount.toFixed(2)} purchase`,
        },
      })
    }

    return { purchase, mc: updatedMc }
  })

  // ── Notifications (fire-and-forget) ─────────────────────
  // Notify merchant OWNER/MANAGER
  // Notify user that scan was confirmed successfully
  sendNotification(
    { type: 'user', userId: scan.userId },
    'SCAN_SUCCESS',
    {
      storeName:  merchant?.storeName ?? undefined,
      points:     amounts.discountPct > 0 ? amounts.discountPct : undefined,
      couponUsed: !!scan.couponId,
    },
  ).catch((e) => console.error('[notify] SCAN_SUCCESS error:', e))

  // Notify sharer if coupon was used and referral reward was earned
  if (scan.couponId && scan.coupon?.sharerId && amounts.referralReward > 0) {
    sendNotification(
      { type: 'user', userId: scan.coupon.sharerId },
      'REFERRAL_EARNED',
      {
        storeName:   merchant?.storeName ?? undefined,
        scenario:    effectiveScenario ?? undefined,
        referralAmt: amounts.referralReward,
        couponUsed:  true,
        discountPct: amounts.discountPct,
      },
    ).catch(() => {})
  }

  // ── Get VIP tier info for response ───────────────────────
  const vipTier = newVipTierId
    ? await prisma.merchantVipTier.findUnique({
        where:  { id: newVipTierId },
        select: { tierName: true, tierLevel: true, couponDiscountPct: true },
      })
    : null

  return apiOk({
    success:    true,
    purchaseId: result.purchase.id,
    scenario: {
      active:     effectiveScenario,
      system:     systemScenario,
      isOverride,
    },
    summary: {
      amount:         amounts.originalAmount,
      discountPct:    amounts.discountPct,
      discountAmt:    amounts.discountAmt,
      finalAmount:    amounts.finalAmount,
      referralReward: amounts.referralReward,
      serviceFee:     amounts.serviceFee,
      discountSource: resolved.discountSource,
    },
    customer: {
      visitCount:      result.mc.visitCount,
      totalSpent:      Number(result.mc.totalSpent),
      isVip:           result.mc.isVip,
      isFirstVisit:    !mc,
      vipTier:         vipTier ?? null,
      vipJustUnlocked: !mc?.isVip && isVip,
    },
  })
}
