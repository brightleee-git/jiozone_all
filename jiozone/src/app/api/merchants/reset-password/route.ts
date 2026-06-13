/**
 * POST /api/merchants/reset-password
 * 公开 API — token 从 email 链接来，本身就是验证
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import bcrypt from 'bcryptjs'

const resetSchema = z.object({
  token:    z.string().min(64).max(64),
  password: z.string().min(8).max(100),
})

export async function POST(req: NextRequest) {
  // Rate limit: 同一 IP 15分钟内最多 10 次（防止 token 暴力破解）
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:reset-password`, 10, 15 * 60 * 1000)
  if (rl) return rl

  // Validate body
  const body = await validateBody(req, resetSchema)
  if (body instanceof NextResponse) return body

  const { token, password } = body

  try {
    const merchant = await prisma.merchant.findFirst({
      where: {
        resetPasswordToken:   token,
        resetPasswordExpires: { gt: new Date() },
      },
    })

    if (!merchant) {
      return apiError('Invalid or expired token', 400)
    }

    // 统一用 rounds=12（与 register 一致）
    const passwordHash = await bcrypt.hash(password, 12)

    await prisma.merchant.update({
      where: { id: merchant.id },
      data:  {
        passwordHash,
        resetPasswordToken:   null,
        resetPasswordExpires: null,
      },
    })

    return apiOk({ message: 'Password reset successfully' })
  } catch (err) {
    console.error('[reset-password]', err)
    return apiError('Internal server error', 500)
  }
}
