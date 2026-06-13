// src/app/admin/dashboard/topups/page.tsx
// Session already validated by layout.tsx — no header needed here

import { prisma }    from '@/lib/prisma'
import TopupsTable   from './TopupsTable'

export default async function AdminTopupsPage() {
  const topups = await prisma.creditTopup.findMany({
    where:   { status: 'PENDING' },
    include: {
      merchant: { select: { storeName: true, email: true } },
      invoice:  { select: { invoiceNo: true, receiptUrl: true, bankRef: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">
        Credit Requests
        {topups.length > 0 && (
          <span className="ml-2 text-sm font-normal text-amber-400">
            {topups.length} pending
          </span>
        )}
      </h1>
      <p className="text-sm text-gray-500 mb-6">
        Review and approve merchant Promotion Credit requests.
      </p>
      <TopupsTable
        topups={topups.map(t => ({
          id:            t.id,
          merchantName:  t.merchant.storeName,
          merchantEmail: t.merchant.email,
          amount:        Number(t.amount),
          creditAdded:   Number(t.creditAdded),
          bankRef:       t.bankRef ?? t.invoice?.bankRef ?? null,
          receiptUrl:    t.receiptUrl ?? t.invoice?.receiptUrl ?? null,
          invoiceNo:     t.invoice?.invoiceNo ?? null,
          createdAt:     t.createdAt.toISOString(),
        }))}
      />
    </div>
  )
}
