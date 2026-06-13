// src/app/merchant/dashboard/credit/page.tsx

import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import CreditClient         from './CreditClient'

export default async function CreditPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')

  const merchantId = (session.user as any).merchantId

  const [merchant, topups] = await Promise.all([
    prisma.merchant.findUnique({
      where:  { id: merchantId },
      select: {
        creditBalance:  true,
        lowCreditAlert: true,
        currency:       true,
        storeName:      true,
        email:          true,
        contactNumber:  true,
        address:        true,
        city:           true,
        state:          true,
      },
    }),
    prisma.creditTopup.findMany({
      where:   { merchantId },
      include: {
        invoice: { select: { id: true, invoiceNo: true, paymentStatus: true } },
      },
      orderBy: { createdAt: 'desc' },
      take:    30,
    }),
  ])

  if (!merchant) redirect('/merchant/login')

  return (
    <CreditClient
      merchantId={merchantId}
      creditBalance={Number(merchant.creditBalance)}
      lowCreditAlert={Number(merchant.lowCreditAlert)}
      currency={merchant.currency as 'MYR' | 'SGD'}
      merchantInfo={{
        storeName:     merchant.storeName,
        email:         merchant.email,
        contactNumber: merchant.contactNumber,
        address:       merchant.address,
        city:          merchant.city,
        state:         merchant.state ?? '',
      }}
      topups={topups.map(t => ({
        id:             t.id,
        amount:         Number(t.amount),
        creditAdded:    Number(t.creditAdded),
        status:         t.status,
        gateway:        t.gateway,
        receiptUrl:     t.receiptUrl,
        bankRef:        t.bankRef,
        rejectedReason: t.rejectedReason,
        createdAt:      t.createdAt.toISOString(),
        approvedAt:     t.approvedAt?.toISOString() ?? null,
        invoiceNo:      t.invoice?.invoiceNo        ?? null,
        invoiceId:      t.invoice?.id               ?? null,
        paymentStatus:  t.invoice?.paymentStatus    ?? null,
      }))}
    />
  )
}
