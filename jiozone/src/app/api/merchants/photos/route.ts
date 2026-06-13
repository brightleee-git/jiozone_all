// src/app/api/merchants/photos/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'
import { deleteFile } from '@/lib/r2'

const schema = z.object({
  photoId: z.string().min(1),
})

export async function DELETE(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:photos-delete`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  try {
    // Verify ownership before deleting
    const photo = await prisma.merchantPhoto.findFirst({
      where: { id: body.photoId, merchantId: auth.merchantId },
    })
    if (!photo) return apiError('Photo not found', 404)

    await prisma.merchantPhoto.delete({ where: { id: body.photoId } })
    deleteFile(photo.url).catch(() => {}) // best-effort R2 cleanup

    return apiOk({ ok: true })
  } catch (err) {
    console.error('[photos-delete]', err)
    return apiError('Internal server error', 500)
  }
}
