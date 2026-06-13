// src/app/api/user/like/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserSession } from '@/lib/userAuth'
import { apiOk, validateBody } from '@/lib/apiHelper'

const schema = z.object({
  merchantId: z.string().uuid(),
  action:     z.enum(['like', 'unlike']),
})

export async function POST(req: NextRequest) {
  const auth = await requireUserSession()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  if (body.action === 'like') {
    await prisma.merchantLike.upsert({
      where:  { userId_merchantId: { userId: auth.userId, merchantId: body.merchantId } },
      create: { userId: auth.userId, merchantId: body.merchantId },
      update: {},
    })
    return apiOk({ liked: true })
  } else {
    await prisma.merchantLike.deleteMany({
      where: { userId: auth.userId, merchantId: body.merchantId },
    })
    return apiOk({ liked: false })
  }
}
