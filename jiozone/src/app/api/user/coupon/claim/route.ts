// src/app/api/user/coupon/claim/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  requireUserAuth, validateBody, apiOk, apiError, rateLimit, getIp,
} from '@/lib/apiHelper'
import { sendNotification } from '@/lib/notifications/send'

const schema = z.object({
  merchantId: z.string().uuid(),
  sharerId:   z.string().uuid(),
})

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:coupon-claim`, 20, 60 * 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth
  const { userId } = auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body
  const { merchantId, sharerId } = body

  // Can't claim your own link
  if (userId === sharerId) return apiError('Cannot claim your own share link', 422)

  // ── 1. Validate sharer is a real customer of this merchant ──
  const sharerCustomer = await prisma.merchantCustomer.findUnique({
    where:   { merchantId_userId: { merchantId, userId: sharerId } },
    include: { user: { select: { tier: true } } },
  })
  if (!sharerCustomer || sharerCustomer.visitCount < 1) {
    return apiError('Share link is not valid', 404)
  }

  // ── 2. Look up share claim limit for sharer's tier ──
  const tierConfigRow = await prisma.lookup.findUnique({
    where: {
      type_code_country_lang: {
        type:    'USER_TIER_CONFIG',
        code:    sharerCustomer.user.tier,
        country: 'MY',
        lang:    'en',
      },
    },
    select: { name: true },
  })
  const shareClaimLimit: number = tierConfigRow
    ? (JSON.parse(tierConfigRow.name).shareClaimLimit as number) ?? 2
    : 2

  // ── 3. Check share limit ──
  const totalAllowed = sharerCustomer.visitCount * shareClaimLimit
  const claimedCount = await prisma.coupon.count({
    where: { sharerId, merchantId, buyerId: { not: null } },
  })
  if (claimedCount >= totalAllowed) {
    return apiError('No more claims available on this link', 422)
  }

  // ── 4. Check not already holding an ACTIVE coupon from this sharer ──
  // USED / EXPIRED coupons are fine — buyer can re-claim to encourage repeat visits.
  const existing = await prisma.coupon.findFirst({
    where:  { sharerId, merchantId, buyerId: userId, status: 'ACTIVE' },
    select: { id: true, status: true, discountPct: true, expiresAt: true },
  })
  if (existing) {
    return NextResponse.json({ error: 'Already claimed', coupon: existing }, { status: 409 })
  }

  // ── 5. Check buyer's coupon slot availability ──
  const [buyer, usedSlots] = await Promise.all([
    prisma.user.findUnique({
      where:  { id: userId },
      select: { couponSlots: true },
    }),
    prisma.coupon.count({
      where: {
        buyerId: userId,
        OR: [
          { status: 'ACTIVE' },
          { status: 'EXPIRED', slotDisabledUntil: { gt: new Date() } },
        ],
      },
    }),
  ])
  if (!buyer) return apiError('User not found', 404)
  if (usedSlots >= buyer.couponSlots) {
    return apiError('All coupon slots are full', 422)
  }

  // ── 6. Snapshot discount rates from merchant coupon settings ──
  // discountPct = face value (max across all periods) shown as "Up to X% off".
  // peakPct / normalPct / quietPct are stored separately so redemption always
  // uses the rate that was advertised at claim time, not whatever changes later.
  // Defaults must match page.tsx: peakPct??0, normalPct??10, quietPct??15
  const couponSettingsRow = await prisma.lookup.findFirst({
    where:  { type: 'MERCHANT_COUPON_SETTINGS', code: merchantId, isActive: true },
    select: { name: true },
  })
  const couponCfg = couponSettingsRow?.name
    ? (() => { try { return JSON.parse(couponSettingsRow.name) } catch { return null } })()
    : null
  const peakPct   = (couponCfg?.peakPct   ?? 0)  as number
  const normalPct = (couponCfg?.normalPct ?? 10) as number
  const quietPct  = (couponCfg?.quietPct  ?? 15) as number
  const discountPct = Math.max(peakPct, normalPct, quietPct)

  // ── 7. Coupon validity: 30 days from now ──
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  // ── 8. Create coupon ──
  const coupon = await prisma.coupon.create({
    data: {
      merchantId,
      sharerId,
      buyerId:    userId,
      discountPct,          // face value (max) — shown to customer
      peakPct,              // snapshot for redemption calculation
      normalPct,            // snapshot for redemption calculation
      quietPct,             // snapshot for redemption calculation
      expiresAt,
      status:     'ACTIVE',
      source:     'SHARE_REFERRAL',
    },
    select: {
      id:          true,
      discountPct: true,
      expiresAt:   true,
      merchant: {
        select: {
          storeName: true,
          slug:      true,
        },
      },
    },
  })

  // Notify sharer that someone claimed their link (fire-and-forget)
  sendNotification(
    { type: 'user', userId: sharerId },
    'COUPON_CLAIMED',
    { storeName: coupon.merchant.storeName },
  ).catch(() => {})

  return apiOk({ coupon }, 201)
}
