// src/app/merchant/dashboard/credit/invoice/[invoiceId]/page.tsx

import { getServerSession } from 'next-auth'
import { redirect, notFound } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import InvoiceClient from './InvoiceClient'

interface Props {
  params: Promise<{ invoiceId: string }>
}

export default async function InvoicePage({ params }: Props) {
  const { invoiceId } = await params

  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')

  const merchantId = (session.user as any).merchantId

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      merchant: {
        select: {
          id:             true,
          storeName:      true,
          contactNumber:  true,
          address:        true,
          city:           true,
          state:          true,
          country:        true,
          currency:       true,
        },
      },
    },
  })

  // Not found or belongs to another merchant
  if (!invoice || invoice.merchantId !== merchantId) notFound()

  return (
    <InvoiceClient
      invoice={{
        id:            invoice.id,
        invoiceNo:     invoice.invoiceNo,
        type:          invoice.type,
        subtotal:      Number(invoice.subtotal),
        transactionFee: Number(invoice.transactionFee),
        total:         Number(invoice.total),
        currency:      invoice.currency,
        paymentMethod: invoice.paymentMethod,
        paymentStatus: invoice.paymentStatus,
        paidAt:        invoice.paidAt?.toISOString()     ?? null,
        receiptUrl:    invoice.receiptUrl                ?? null,
        bankRef:       invoice.bankRef                   ?? null,
        rejectedReason: invoice.rejectedReason           ?? null,
        approvedAt:    invoice.approvedAt?.toISOString() ?? null,
        createdAt:     invoice.createdAt.toISOString(),
      }}
      merchant={{
        storeName:     invoice.merchant.storeName,
        contactNumber: invoice.merchant.contactNumber,
        address:       invoice.merchant.address,
        city:          invoice.merchant.city,
        state:         invoice.merchant.state ?? '',
        country:       invoice.merchant.country,
        currency:      invoice.merchant.currency as 'MYR' | 'SGD',
      }}
    />
  )
}
