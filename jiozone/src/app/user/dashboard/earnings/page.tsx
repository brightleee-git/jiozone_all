// src/app/user/dashboard/earnings/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import UserEarningsClient   from './UserEarningsClient'

export default async function EarningsPage() {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any
  if (!token?.userId) redirect('/user/login')

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [user, earningsRaw] = await Promise.all([
    prisma.user.findUnique({
      where:  { id: token.userId },
      select: { rewardsWallet: true },
    }),
    prisma.creditTransaction.findMany({
      where:   { userId: token.userId, type: 'REFERRAL_EARNED' },
      orderBy: { createdAt: 'desc' },
      take:    100,
      include: {
        merchant: {
          select: {
            storeName: true,
            photos: { where: { type: 'LOGO' }, take: 1, select: { url: true } },
          },
        },
      },
    }),
  ])

  const earnings = earningsRaw.map(e => ({
    id:          e.id,
    amount:      Number(e.amount),
    description: e.description ?? null,
    createdAt:   e.createdAt.toISOString(),
    isPending:   e.createdAt > sevenDaysAgo,
    availableAt: new Date(e.createdAt.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    storeName:   e.merchant?.storeName ?? null,
    logoUrl:     e.merchant?.photos[0]?.url ?? null,
  }))

  const pendingAmt   = earnings.filter(e =>  e.isPending).reduce((s, e) => s + e.amount, 0)
  const availableAmt = earnings.filter(e => !e.isPending).reduce((s, e) => s + e.amount, 0)

  return (
    <UserEarningsClient
      rewardsWallet={Number(user?.rewardsWallet ?? 0)}
      earnings={earnings}
      availableAmt={availableAmt}
      pendingAmt={pendingAmt}
    />
  )
}
