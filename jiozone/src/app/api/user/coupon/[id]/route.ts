// src/app/api/user/coupon/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma }                    from '@/lib/prisma'
import { requireUserAuth, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

export async function DELETE(
  req:     NextRequest,
  ctx:     { params: Promise<{ id: string }> },
) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:coupon-cancel`, 10, 60 * 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth
  const { userId } = auth

  // ── Check feature flag ────────────────────────────────────
  const flag = await prisma.lookup.findFirst({
    where:  { type: 'SITE_CONFIG', code: 'COUPON_CANCEL' },
    select: { isActive: true },
  })
  // Default to enabled when no record exists (developer convenience)
  const cancelEnabled = !flag || flag.isActive
  if (!cancelEnabled) return apiError('Coupon cancellation is currently disabled', 403)

  const { id } = await ctx.params

  // ── Validate ownership + status ───────────────────────────
  const coupon = await prisma.coupon.findUnique({
    where:  { id },
    select: { id: true, buyerId: true, status: true },
  })

  if (!coupon || coupon.buyerId !== userId) return apiError('Coupon not found', 404)
  if (coupon.status !== 'ACTIVE')           return apiError('Only active coupons can be cancelled', 422)

  // ── Delete (no slot penalty for user-initiated cancel) ────
  await prisma.coupon.delete({ where: { id } })

  return apiOk({ message: 'Coupon cancelled' })
}
