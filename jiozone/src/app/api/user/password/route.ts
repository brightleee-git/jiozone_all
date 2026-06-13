import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { requireUserAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword:     z.string().min(8),
})

export async function PATCH(req: NextRequest) {
  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const user = await prisma.user.findUnique({ where: { id: auth.userId } })
  if (!user?.passwordHash) return apiError('No password set', 400)

  const valid = await bcrypt.compare(body.currentPassword, user.passwordHash)
  if (!valid) return apiError('Current password is incorrect', 401)

  const hash = await bcrypt.hash(body.newPassword, 10)
  await prisma.user.update({ where: { id: auth.userId }, data: { passwordHash: hash } })

  return apiOk({ ok: true })
}
