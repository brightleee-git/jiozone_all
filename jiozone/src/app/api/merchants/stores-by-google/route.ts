/**
 * POST /api/merchants/stores-by-google
 * 多店选择流程 — Google Native 版
 * 验证 idToken，返回该 email 对应的所有 store 列表。
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { OAuth2Client } from 'google-auth-library'
import { prisma } from '@/lib/prisma'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

const schema = z.object({
  idToken: z.string().min(1),
})

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:stores-by-google`, 10, 60 * 1000)
  if (rl) return rl

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken:  body.idToken,
      audience: process.env.GOOGLE_CLIENT_ID!,
    })
    const payload = ticket.getPayload()
    if (!payload?.email) return apiError('Invalid token', 401)

    const users = await prisma.merchantUser.findMany({
      where:  { email: payload.email.toLowerCase(), isActive: true },
      select: {
        role:     true,
        merchant: { select: { id: true, storeName: true, status: true } },
      },
    })

    if (users.length === 0) return apiError('No merchant account for this Google account', 404)

    const stores = users.map(u => ({
      merchantId: u.merchant.id,
      storeName:  u.merchant.storeName,
      status:     u.merchant.status,
      role:       u.role,
    }))

    return apiOk({ stores })
  } catch {
    return apiError('Invalid token', 401)
  }
}
