/**
 * POST /api/merchants/stores-by-email
 * 公开 API — 用于多店选择流程
 *
 * 验证 email + password，返回该 email 对应的所有 store 列表。
 * 只在 authOptions 返回 MULTI_STORE 错误时才调用。
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import bcrypt from 'bcryptjs'

const schema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
})

export async function POST(req: NextRequest) {
  // Rate limit — prevent brute force store enumeration
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:stores-by-email`, 10, 60 * 1000)
  if (rl) return rl

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const { email, password } = body

  // Find all merchantUser records for this email
  const users = await prisma.merchantUser.findMany({
    where:  { email: email.toLowerCase(), isActive: true },
    select: {
      id:           true,
      passwordHash: true,
      role:         true,
      merchant: {
        select: {
          id:        true,
          storeName: true,
          status:    true,
        },
      },
    },
  })

  if (users.length === 0) return apiError('Invalid credentials', 401)

  // Verify password against first record (all records for same email share same hash)
  const valid = await bcrypt.compare(password, users[0].passwordHash)
  if (!valid) return apiError('Invalid credentials', 401)

  const stores = users.map(u => ({
    merchantId: u.merchant.id,
    storeName:  u.merchant.storeName,
    status:     u.merchant.status,
    role:       u.role,
  }))

  return apiOk({ stores })
}
