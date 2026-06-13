// src/app/api/user/purchases/route.ts
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireUserAuth, apiOk } from '@/lib/apiHelper'

export async function GET() {
  const auth = await requireUserAuth()
  if (auth instanceof NextResponse) return auth

  const purchases = await prisma.purchase.findMany({
    where:   { userId: auth.userId },
    orderBy: { confirmedAt: 'desc' },
    take:    50,
    select: {
      id:           true,
      confirmedAt:  true,
      originalAmount: true,
      discountPct:  true,
      discountAmt:  true,
      finalAmount:  true,
      scanType:     true,
      scenarioType: true,
      merchant: {
        select: {
          id:        true,
          storeName: true,
          photos: {
            where:  { type: 'LOGO' },
            take:   1,
            select: { url: true },
          },
        },
      },
      coupon: {
        select: { discountPct: true },
      },
    },
  })

  const result = purchases.map(p => ({
    id:             p.id,
    confirmedAt:    p.confirmedAt.toISOString(),
    originalAmount: Number(p.originalAmount ?? p.finalAmount),
    discountPct:    p.discountPct,
    discountAmt:    Number(p.discountAmt),
    finalAmount:    Number(p.finalAmount),
    scanType:       p.scanType,
    scenarioType:   p.scenarioType,
    merchant: {
      id:        p.merchant.id,
      storeName: p.merchant.storeName,
      logoUrl:   p.merchant.photos[0]?.url ?? null,
    },
  }))

  return apiOk({ purchases: result })
}
