// src/app/merchant/dashboard/scan/page.tsx
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import ScanClient from './ScanClient'

export default async function ScanPage() {
  const session = await getServerSession(authOptions)
  const user    = session?.user as any
  if (!user?.merchantId) redirect('/merchant/login')

  const merchant = await prisma.merchant.findUnique({
    where:  { id: user.merchantId },
    select: {
      id:              true,
      storeName:       true,
      status:          true,
      creditBalance:   true,
      lowCreditAlert:  true,
      defaultDiscount: true,
      vipTiers: {
        where:   { isActive: true },
        orderBy: { minSpent: 'asc' },
        select: {
          id:                true,
          tierLevel:         true,
          tierName:          true,
          couponDiscountPct: true,
          minSpent:          true,
          minVisits:         true,
        },
      },
    },
  })

  if (!merchant) redirect('/merchant/login')

  return (
    <ScanClient
      merchantId={merchant.id}
      storeName={merchant.storeName}
      merchantStatus={merchant.status}
      creditBalance={Number(merchant.creditBalance)}
      lowCreditAlert={Number(merchant.lowCreditAlert)}
      defaultDiscount={merchant.defaultDiscount}
      vipTiers={merchant.vipTiers.map(t => ({
        ...t,
        minSpent: Number(t.minSpent),
      }))}
    />
  )
}
