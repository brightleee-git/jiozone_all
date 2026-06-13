// src/app/api/pay/cancel/[scanId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserSession } from '@/lib/userAuth'
import { apiOk, apiError } from '@/lib/apiHelper'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scanId: string }> }
) {
  const auth = await getUserSession()
  if (!auth) return apiError('Unauthorized', 401)

  const { scanId } = await params

  const scan = await prisma.pendingScan.findUnique({
    where: { id: scanId },
    select: { id: true, userId: true, status: true },
  })

  if (!scan) return apiError('Scan not found', 404)
  if (scan.userId !== auth.userId) return apiError('Unauthorized', 403)
  if (scan.status !== 'PENDING') return apiError('Cannot cancel — already ' + scan.status, 400)

  await prisma.pendingScan.update({
    where: { id: scanId },
    data:  { status: 'CANCELLED' },
  })

  return apiOk({ cancelled: true })
}
