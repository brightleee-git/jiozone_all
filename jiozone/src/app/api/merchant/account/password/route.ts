// src/app/api/merchant/account/password/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'
import bcrypt from 'bcryptjs'

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8),
})

export async function PATCH(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const user = await prisma.merchantUser.findUnique({
    where:  { id: auth.merchantUserId },
    select: { passwordHash: true },
  })
  if (!user) return apiError('Not found', 404)

  const valid = await bcrypt.compare(body.currentPassword, user.passwordHash)
  if (!valid) return apiError('Current password is incorrect', 400)

  const newHash = await bcrypt.hash(body.newPassword, 12)
  await prisma.merchantUser.update({
    where: { id: auth.merchantUserId },
    data:  { passwordHash: newHash },
  })

  return apiOk({ ok: true })
}
