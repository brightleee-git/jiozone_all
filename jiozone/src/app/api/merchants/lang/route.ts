/**
 * PATCH /api/merchants/lang
 * 需要 merchant session
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'

const langSchema = z.object({
  lang: z.enum(['en', 'zh', 'ms']),
})

export async function PATCH(req: NextRequest) {
  // 验证 session
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  // Validate body
  const body = await validateBody(req, langSchema)
  if (body instanceof NextResponse) return body

  try {
    await prisma.merchant.update({
      where: { id: auth.merchantId },
      data:  { preferredLang: body.lang },
    })

    return apiOk({ ok: true })
  } catch (err) {
    console.error('[lang]', err)
    return apiError('Internal server error', 500)
  }
}
