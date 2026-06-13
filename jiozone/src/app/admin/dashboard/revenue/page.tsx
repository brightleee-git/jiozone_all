// src/app/admin/dashboard/revenue/page.tsx
import { requireAdminSession } from '@/lib/adminAuth'
import { redirect }            from 'next/navigation'
import { prisma }              from '@/lib/prisma'
import RevenueClient           from './RevenueClient'

export default async function RevenuePage() {
  const session = await requireAdminSession()
  if (!session) redirect('/admin/login')

  // ── All SERVICE_FEE and REFERRAL_EARNED transactions ──────
  const [serviceFeeRows, referralRows, purchaseSummary] = await Promise.all([

    // Platform service fees (5% per discounted purchase)
    prisma.creditTransaction.findMany({
      where:   { type: 'SERVICE_FEE' },
      orderBy: { createdAt: 'desc' },
      take:    200,
      include: {
        merchant: { select: { id: true, storeName: true } },
        purchase: { select: { originalAmount: true, discountPct: true, finalAmount: true } },
      },
    }),

    // Referral rewards paid out to sharers
    prisma.creditTransaction.findMany({
      where:   { type: 'REFERRAL_EARNED' },
      orderBy: { createdAt: 'desc' },
      take:    200,
      include: {
        merchant: { select: { id: true, storeName: true } },
      },
    }),

    // Aggregate per merchant
    prisma.creditTransaction.groupBy({
      by:    ['merchantId', 'type'],
      where: { type: { in: ['SERVICE_FEE', 'REFERRAL_REWARD'] } },
      _sum:  { amount: true },
      _count: { id: true },
    }),
  ])

  // ── Build per-merchant summary ────────────────────────────
  const merchantMap = new Map<string, { storeName: string; serviceFee: number; referralPaid: number; txCount: number }>()

  for (const row of purchaseSummary) {
    if (!row.merchantId) continue
    if (!merchantMap.has(row.merchantId)) {
      merchantMap.set(row.merchantId, { storeName: '', serviceFee: 0, referralPaid: 0, txCount: 0 })
    }
    const entry = merchantMap.get(row.merchantId)!
    if (row.type === 'SERVICE_FEE')      { entry.serviceFee   += Number(row._sum.amount ?? 0); entry.txCount += row._count.id }
    if (row.type === 'REFERRAL_REWARD')  { entry.referralPaid += Number(row._sum.amount ?? 0) }
  }

  // Attach store names from serviceFeeRows
  for (const r of serviceFeeRows) {
    if (r.merchantId && merchantMap.has(r.merchantId)) {
      merchantMap.get(r.merchantId)!.storeName = r.merchant?.storeName ?? r.merchantId
    }
  }

  const byMerchant = Array.from(merchantMap.entries())
    .map(([id, v]) => ({ merchantId: id, ...v }))
    .sort((a, b) => b.serviceFee - a.serviceFee)

  // ── Top-level totals ──────────────────────────────────────
  const totalServiceFee  = serviceFeeRows.reduce((s, r) => s + Number(r.amount), 0)
  const totalReferralOut = referralRows.reduce((s, r)   => s + Number(r.amount), 0)

  const fees = serviceFeeRows.map(r => ({
    id:             r.id,
    createdAt:      r.createdAt.toISOString(),
    merchantName:   r.merchant?.storeName ?? '—',
    amount:         Number(r.amount),
    purchaseAmt:    Number(r.purchase?.originalAmount ?? 0),
    discountPct:    r.purchase?.discountPct ?? 0,
  }))

  const referrals = referralRows.map(r => ({
    id:           r.id,
    createdAt:    r.createdAt.toISOString(),
    merchantName: r.merchant?.storeName ?? '—',
    amount:       Number(r.amount),
    description:  r.description ?? '',
  }))

  return (
    <RevenueClient
      totalServiceFee={totalServiceFee}
      totalReferralOut={totalReferralOut}
      byMerchant={byMerchant}
      fees={fees}
      referrals={referrals}
    />
  )
}
