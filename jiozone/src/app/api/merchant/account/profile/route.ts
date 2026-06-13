// src/app/api/merchant/account/profile/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'

const schema = z.object({
  name: z.string().min(1).max(100),
})

export async function PATCH(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  await prisma.merchantUser.update({
    where: { id: auth.merchantUserId },
    data:  { name: body.name },
  })

  return apiOk({ ok: true })
}
