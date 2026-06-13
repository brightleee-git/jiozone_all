import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'

const schema = z.object({
  name:     z.string().min(1).max(100).optional(),
  email:    z.string().email().optional(),
  birthday: z.string().nullable().optional(), // ISO date string "YYYY-MM-DD"
})

export async function PATCH(req: NextRequest) {
  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  if (body.email) {
    const existing = await prisma.user.findUnique({ where: { email: body.email } })
    if (existing && existing.id !== auth.userId) return apiError('Email already in use', 409)
  }

  const updated = await prisma.user.update({
    where: { id: auth.userId },
    data: {
      ...(body.name     !== undefined && { name: body.name }),
      ...(body.email    !== undefined && { email: body.email }),
      ...(body.birthday !== undefined && {
        birthday: body.birthday ? new Date(body.birthday) : null,
      }),
    },
    select: { id: true, name: true, email: true, birthday: true },
  })

  return apiOk({ user: updated })
}
