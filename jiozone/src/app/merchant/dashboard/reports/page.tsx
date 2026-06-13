// src/app/merchant/dashboard/reports/page.tsx
import { requireMerchantSession } from '@/lib/auth'
import { redirect }               from 'next/navigation'
import { prisma }                 from '@/lib/prisma'
import ReportsClient              from './ReportsClient'

export default async function ReportsPage() {
  const session = await requireMerchantSession()
  if (!session) redirect('/merchant/login')

  const merchantId = session.merchantId

  const [
    merchant,
    creditByType,
    topupAgg,
    purchaseAgg,
    byScenario,
    byScanType,
    recentPurchases,
  ] = await Promise.all([

    // Current credit balance
    prisma.merchant.findUnique({
      where:  { id: merchantId },
      select: { creditBalance: true },
    }),

    // Credits spent breakdown (SERVICE_FEE + REFERRAL_REWARD)
    prisma.creditTransaction.groupBy({
      by:    ['type'],
      where: { merchantId, type: { in: ['SERVICE_FEE', 'REFERRAL_REWARD'] } },
      _sum:  { amount: true },
      _count: { id: true },
    }),

    // Total approved topups (credits added)
    prisma.creditTopup.aggregate({
      where: { merchantId, status: 'APPROVED' },
      _sum:  { creditAdded: true },
    }),

    // Overall purchase stats
    prisma.purchase.aggregate({
      where: { merchantId },
      _sum:  { originalAmount: true, discountAmt: true, finalAmount: true },
      _count: { id: true },
    }),

    // By scenario
    prisma.purchase.groupBy({
      by:     ['scenarioType'],
      where:  { merchantId },
      _sum:   { originalAmount: true, discountAmt: true, finalAmount: true },
      _count: { id: true },
    }),

    // By scan type (COUPON vs CHECKIN)
    prisma.purchase.groupBy({
      by:     ['scanType'],
      where:  { merchantId },
      _sum:   { originalAmount: true, discountAmt: true },
      _count: { id: true },
    }),

    // Recent transactions
    prisma.purchase.findMany({
      where:   { merchantId },
      orderBy: { confirmedAt: 'desc' },
      take:    100,
      select: {
        id:             true,
        confirmedAt:    true,
        originalAmount: true,
        discountPct:    true,
        discountAmt:    true,
        finalAmount:    true,
        scanType:       true,
        scenarioType:   true,
        referralReward: true,
        serviceFee:     true,
        user: { select: { name: true } },
      },
    }),
  ])

  // ── Derived values ────────────────────────────────────────

  const creditBalance    = Number(merchant?.creditBalance ?? 0)
  const totalTopups      = Number(topupAgg._sum.creditAdded ?? 0)

  const spentMap = Object.fromEntries(creditByType.map(r => [r.type, Number(r._sum.amount ?? 0)]))
  const paidToSharers   = spentMap['REFERRAL_REWARD'] ?? 0
  const paidToPlatform  = spentMap['SERVICE_FEE']     ?? 0
  const totalSpent      = paidToSharers + paidToPlatform

  const totalSales      = Number(purchaseAgg._sum.originalAmount ?? 0)
  const totalDiscount   = Number(purchaseAgg._sum.discountAmt    ?? 0)
  const totalFinal      = Number(purchaseAgg._sum.finalAmount    ?? 0)
  const txCount         = purchaseAgg._count.id

  return (
    <ReportsClient
      creditBalance={creditBalance}
      totalTopups={totalTopups}
      totalSpent={totalSpent}
      paidToSharers={paidToSharers}
      paidToPlatform={paidToPlatform}
      totalSales={totalSales}
      totalDiscount={totalDiscount}
      totalFinal={totalFinal}
      txCount={txCount}
      byScenario={byScenario.map(r => ({
        scenario:  r.scenarioType ?? 'NONE',
        count:     r._count.id,
        salesAmt:  Number(r._sum.originalAmount ?? 0),
        discountAmt: Number(r._sum.discountAmt  ?? 0),
        finalAmt:  Number(r._sum.finalAmount    ?? 0),
      }))}
      byScanType={byScanType.map(r => ({
        type:       r.scanType,
        count:      r._count.id,
        salesAmt:   Number(r._sum.originalAmount ?? 0),
        discountAmt: Number(r._sum.discountAmt   ?? 0),
      }))}
      transactions={recentPurchases.map(p => ({
        id:           p.id,
        confirmedAt:  p.confirmedAt.toISOString(),
        customerName: p.user?.name ?? null,
        originalAmt:  Number(p.originalAmount ?? p.finalAmount),
        discountPct:  p.discountPct,
        discountAmt:  Number(p.discountAmt),
        finalAmt:     Number(p.finalAmount),
        scanType:     p.scanType,
        scenario:     p.scenarioType ?? null,
        referral:     Number(p.referralReward ?? 0),
        fee:          Number(p.serviceFee     ?? 0),
      }))}
    />
  )
}
