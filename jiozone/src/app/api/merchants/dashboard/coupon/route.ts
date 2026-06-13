// src/app/api/merchants/dashboard/coupon/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z }                         from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma }                    from '@/lib/prisma'

const PutSchema = z.object({
  peakPct:         z.number().int().min(0).max(100),
  normalPct:       z.number().int().min(0).max(100),
  quietPct:        z.number().int().min(0).max(100),
  sharerPeakPct:   z.number().int().min(0).max(100),
  sharerNormalPct: z.number().int().min(0).max(100),
  sharerQuietPct:  z.number().int().min(0).max(100),
})

export async function PUT(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:coupon-put`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth
  const { merchantId } = auth

  const body = await validateBody(req, PutSchema)
  if (body instanceof NextResponse) return body

  try {
    const value = JSON.stringify(body)

    const existing = await prisma.lookup.findFirst({
      where: { type: 'MERCHANT_COUPON_SETTINGS', code: merchantId },
    })

    if (existing) {
      await prisma.lookup.update({
        where: { id: existing.id },
        data:  { name: value, isActive: true },
      })
    } else {
      await prisma.lookup.create({
        data: {
          type:     'MERCHANT_COUPON_SETTINGS',
          code:     merchantId,
          name:     value,
          isActive: true,
        },
      })
    }

    return apiOk({ ok: true })
  } catch (err) {
    console.error('[coupon-put]', err)
    return apiError('Internal server error', 500)
  }
}
