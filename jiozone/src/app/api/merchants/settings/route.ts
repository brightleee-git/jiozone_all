// src/app/api/merchants/settings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  storeName:      z.string().min(1).max(100),
  storeNameZh:    z.string().max(100).nullable().optional(),
  storeNameMs:    z.string().max(100).nullable().optional(),
  subCategory:    z.string().max(100).nullable().optional(),
  contactNumber:  z.string().min(1).max(20),
  whatsappNumber: z.string().max(20).nullable().optional(),
  descriptionEn:  z.string().max(2000).nullable().optional(),
  descriptionZh:  z.string().max(2000).nullable().optional(),
  descriptionMs:  z.string().max(2000).nullable().optional(),
  businessHours:  z.string().max(500).nullable().optional(),
})

export async function PATCH(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:settings`, 20, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  try {
    await prisma.merchant.update({
      where: { id: auth.merchantId },
      data:  {
        storeName:      body.storeName,
        storeNameZh:    body.storeNameZh    ?? null,
        storeNameMs:    body.storeNameMs    ?? null,
        subCategory:    body.subCategory    ?? null,
        contactNumber:  body.contactNumber,
        whatsappNumber: body.whatsappNumber ?? null,
        descriptionEn:  body.descriptionEn  ?? null,
        descriptionZh:  body.descriptionZh  ?? null,
        descriptionMs:  body.descriptionMs  ?? null,
        businessHours:  body.businessHours  ?? null,
      },
    })
    return apiOk({ ok: true })
  } catch (err) {
    console.error('[settings]', err)
    return apiError('Internal server error', 500)
  }
}
