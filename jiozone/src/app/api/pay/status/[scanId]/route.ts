// src/app/api/pay/status/[scanId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserSession } from '@/lib/userAuth'
import { apiOk, apiError } from '@/lib/apiHelper'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ scanId: string }> }
) {
  const auth = await getUserSession()
  if (!auth) return apiError('Unauthorized', 401)

  const { scanId } = await params

  const scan = await prisma.pendingScan.findUnique({
    where: { id: scanId },
    include: {
      merchant: {
        select: { storeName: true, slug: true },
      },
    },
  })

  if (!scan) return apiError('Scan not found', 404)
  if (scan.userId !== auth.userId) return apiError('Unauthorized', 403)

  // Auto-expire check
  if (scan.status === 'PENDING' && new Date() > scan.expiresAt) {
    await prisma.pendingScan.update({
      where: { id: scanId },
      data:  { status: 'EXPIRED' },
    })
    return apiOk({ status: 'EXPIRED' })
  }

  // If confirmed, fetch purchase separately via purchaseId
  let purchase = null
  if (scan.status === 'CONFIRMED' && scan.purchaseId) {
    const p = await prisma.purchase.findUnique({
      where:  { id: scan.purchaseId },
      select: {
        amount:      true,
        discountAmt: true,
        finalAmount: true,
        discountPct: true,
        scanType:    true,
      },
    })
    if (p) {
      purchase = {
        amount:      Number(p.amount),
        discountAmt: Number(p.discountAmt),
        finalAmount: Number(p.finalAmount),
        discountPct: p.discountPct,
        scanType:    p.scanType,
      }
    }
  }

  return apiOk({
    status:    scan.status,
    scanId:    scan.id,
    storeName: scan.merchant.storeName,
    expiresAt: scan.expiresAt.toISOString(),
    createdAt: scan.createdAt.toISOString(),
    purchase,
  })
}
