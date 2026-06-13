// src/app/api/user/register/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { rateLimit, getIp, apiOk, apiError, validateBody } from '@/lib/apiHelper'

const schema = z.object({
  name:     z.string().min(2, 'Name too short').max(60),
  email:    z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
})

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:user-register`, 10, 60 * 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  const existing = await prisma.user.findUnique({
    where: { email: body.email },
    select: { id: true },
  })
  if (existing) return apiError('Email already registered', 409)

  const passwordHash = await bcrypt.hash(body.password, 12)

  const user = await prisma.user.create({
    data: {
      name:         body.name,
      email:        body.email,
      passwordHash,
      birthday:     new Date(body.birthday),
    },
    select: { id: true, name: true, email: true },
  })

  return apiOk({ user }, 201)
}
