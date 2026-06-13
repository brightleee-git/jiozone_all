/**
 * POST /api/merchants/stores-by-apple
 * 多店选择流程 — Apple Native 版
 * 验证 idToken，返回该账号对应的所有 store 列表。
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { jwtVerify, createRemoteJWKSet } from 'jose'
import { prisma } from '@/lib/prisma'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

const appleJWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'))

const schema = z.object({
  idToken: z.string().min(1),
})

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:stores-by-apple`, 10, 60 * 1000)
  if (rl) return rl

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  try {
    const { payload } = await jwtVerify(body.idToken, appleJWKS, {
      issuer:   'https://appleid.apple.com',
      audience: process.env.APPLE_MERCHANT_APP_BUNDLE_ID,
    })
    const { sub, email } = payload as { sub: string; email?: string }

    let users = await prisma.merchantUser.findMany({
      where:  { appleId: sub, isActive: true },
      select: {
        role:     true,
        merchant: { select: { id: true, storeName: true, status: true } },
      },
    })

    if (users.length === 0 && email) {
      users = await prisma.merchantUser.findMany({
        where:  { email: email.toLowerCase(), isActive: true },
        select: {
          role:     true,
          merchant: { select: { id: true, storeName: true, status: true } },
        },
      })
    }

    if (users.length === 0) return apiError('No merchant account for this Apple account', 404)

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
