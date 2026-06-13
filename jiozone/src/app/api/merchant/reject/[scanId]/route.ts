// src/app/api/merchant/reject/[scanId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk, apiError } from '@/lib/apiHelper'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scanId: string }> }
) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const { scanId } = await params

  const scan = await prisma.pendingScan.findUnique({
    where:  { id: scanId },
    select: { id: true, merchantId: true, status: true },
  })

  if (!scan) return apiError('Scan not found', 404)
  if (scan.merchantId !== auth.merchantId) return apiError('Unauthorized', 403)
  if (scan.status !== 'PENDING') return apiError('Scan is no longer pending', 400)

  await prisma.pendingScan.update({
    where: { id: scanId },
    data:  { status: 'REJECTED' },
  })

  return apiOk({ rejected: true })
}
