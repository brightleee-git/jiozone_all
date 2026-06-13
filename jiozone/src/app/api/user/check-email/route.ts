// src/app/api/user/check-email/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit, getIp, apiOk } from '@/lib/apiHelper'

export async function GET(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:user-check-email`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const email = req.nextUrl.searchParams.get('email') ?? ''
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  return apiOk({ taken: !!user })
}
