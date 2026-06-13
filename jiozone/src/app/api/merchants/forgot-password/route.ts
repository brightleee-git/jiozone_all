/**
 * POST /api/merchants/forgot-password
 * 公开 API — 无需 session
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { sendMail } from '@/lib/mailer'
import { passwordResetEmail } from '@/lib/emails/passwordReset'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import crypto from 'crypto'

const forgotSchema = z.object({
  email: z.string().email(),
  lang:  z.enum(['en', 'zh', 'ms']).default('en'),
})

export async function POST(req: NextRequest) {
  // Rate limit: 同一 IP 1小时内最多 5 次（防止邮箱枚举 + spam）
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:forgot-password`, 5, 60 * 60 * 1000)
  if (rl) return rl

  // Validate body
  const body = await validateBody(req, forgotSchema)
  if (body instanceof NextResponse) return body

  const { email, lang } = body

  try {
    const merchant = await prisma.merchant.findUnique({
      where: { email: email.toLowerCase() },
    })

    // 安全：无论 email 存不存在都返回同样的消息，防止枚举
    if (!merchant) {
      return apiOk({ message: 'If this email exists, a reset link has been sent.' })
    }

    const token   = crypto.randomBytes(32).toString('hex')
    const expires = new Date(Date.now() + 60 * 60 * 1000) // 1小时

    await prisma.merchant.update({
      where: { id: merchant.id },
      data:  {
        resetPasswordToken:   token,
        resetPasswordExpires: expires,
      },
    })

    const mailLang    = lang || merchant.preferredLang || 'en'
    const resetUrl    = `${process.env.NEXTAUTH_URL}/merchant/reset-password?token=${token}&lang=${mailLang}`
    const emailContent = passwordResetEmail(resetUrl, mailLang as any)

    await sendMail({
      to:      merchant.email,
      subject: emailContent.subject,
      html:    emailContent.html,
    })

    return apiOk({ message: 'If this email exists, a reset link has been sent.' })
  } catch (err) {
    console.error('[forgot-password]', err)
    return apiError('Internal server error', 500)
  }
}
