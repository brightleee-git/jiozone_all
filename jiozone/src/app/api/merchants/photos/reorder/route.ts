// src/app/api/merchants/photos/reorder/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  ids: z.array(z.string()).min(1).max(50),
})

export async function PATCH(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:photos-reorder`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  try {
    // Verify all photos belong to this merchant
    const photos = await prisma.merchantPhoto.findMany({
      where: { id: { in: body.ids }, merchantId: auth.merchantId },
      select: { id: true },
    })
    if (photos.length !== body.ids.length) return apiError('Invalid photo IDs', 400)

    // Update order in a transaction
    await prisma.$transaction(
      body.ids.map((id, index) =>
        prisma.merchantPhoto.update({
          where: { id },
          data:  { order: index },
        })
      )
    )

    return apiOk({ ok: true })
  } catch (err) {
    console.error('[photos-reorder]', err)
    return apiError('Internal server error', 500)
  }
}
