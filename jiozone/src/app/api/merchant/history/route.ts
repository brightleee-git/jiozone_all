// src/app/api/merchant/history/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, apiOk } from '@/lib/apiHelper'

export async function GET(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const purchases = await prisma.purchase.findMany({
    where:   { merchantId: auth.merchantId },
    orderBy: { confirmedAt: 'desc' },
    take:    50,
    select: {
      id:          true,
      confirmedAt: true,
      amount:      true,
      discountAmt: true,
      finalAmount: true,
      discountPct: true,
      scanType:    true,
      couponId:    true,
      user: {
        select: { name: true },
      },
    },
  })

  return apiOk({
    history: purchases.map(p => ({
      id:          p.id,
      confirmedAt: p.confirmedAt.toISOString(),
      amount:      Number(p.amount),
      discountAmt: Number(p.discountAmt),
      finalAmount: Number(p.finalAmount),
      discountPct: p.discountPct,
      scanType:    p.scanType,
      hasCoupon:   !!p.couponId,
      userName:    p.user.name,
    })),
  })
}
