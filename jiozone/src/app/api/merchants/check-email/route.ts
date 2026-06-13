/**
 * GET /api/merchants/check-email
 * 公开 API — 注册时实时检查邮箱唯一性
 */
import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'

export async function GET(req: NextRequest) {
  // Rate limit: 同一 IP 1分钟内最多 30 次（用户打字时实时触发）
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:check-email`, 30, 60 * 1000)
  if (rl) return rl

  const email = req.nextUrl.searchParams.get('email')
  if (!email) return apiOk({ taken: false })

  // 用 Zod 验证，跟前端 schema 一致
  const { z } = await import('zod')
  if (!z.string().email().safeParse(email).success) return apiOk({ taken: false })

  try {
    const existing = await prisma.merchant.findUnique({
      where:  { email: email.toLowerCase() },
      select: { id: true }, // 只取 id，不暴露其他信息
    })

    return apiOk({ taken: !!existing })
  } catch (err) {
    console.error('[check-email]', err)
    return apiError('Internal server error', 500)
  }
}
