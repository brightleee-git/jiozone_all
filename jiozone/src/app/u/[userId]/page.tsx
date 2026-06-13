// src/app/u/[userId]/page.tsx
import { getServerSession } from 'next-auth'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { authOptions } from '@/lib/authOptions'
import UserProfileClient from './UserProfileClient'

interface Props {
  params: Promise<{ userId: string }>
}

export default async function UserProfilePage({ params }: Props) {
  const { userId } = await params

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id:            true,
      name:          true,
      email:         true,
      tier:          true,
      totalSpent:    true,
      rewardsWallet: true,
      createdAt:     true,
      merchantCustomers: {
        where:   { visitCount: { gt: 0 } },
        orderBy: { lastVisit: 'desc' },
        take:    20,
        include: {
          merchant: {
            select: {
              id:        true,
              storeName: true,
              slug:      true,
              city:      true,
              category:  true,
              photos: {
                where: { type: 'LOGO' },
                take:  1,
              },
            },
          },
          vipTier: {
            select: {
              tierName:          true,
              tierLevel:         true,
              couponDiscountPct: true,
            },
          },
        },
      },
      likedMerchants: {
        orderBy: { createdAt: 'desc' },
        include: {
          merchant: {
            select: {
              id:        true,
              storeName: true,
              slug:      true,
              city:      true,
              category:  true,
              photos: {
                where: { type: 'LOGO' },
                take:  1,
              },
            },
          },
        },
      },
      purchases: {
        orderBy: { confirmedAt: 'desc' },
        take:    10,
        include: {
          merchant: { select: { storeName: true, slug: true } },
        },
      },
    },
  })

  if (!user) return notFound()

  const session    = await getServerSession(authOptions)
  const sessionUser = session?.user as any
  const isOwner    = sessionUser?.userId === userId

  const serialized = {
    ...user,
    totalSpent:    Number(user.totalSpent),
    rewardsWallet: Number(user.rewardsWallet),
    createdAt:     user.createdAt.toISOString(),
    merchantCustomers: user.merchantCustomers.map(mc => ({
      ...mc,
      totalSpent: Number(mc.totalSpent),
      firstVisit: mc.firstVisit?.toISOString() ?? null,
      lastVisit:  mc.lastVisit?.toISOString() ?? null,
    })),
    purchases: user.purchases.map(p => ({
      ...p,
      amount:      Number(p.amount),
      discountAmt: Number(p.discountAmt),
      finalAmount: Number(p.finalAmount),
      confirmedAt: p.confirmedAt.toISOString(),
    })),
  }

  return <UserProfileClient user={serialized} isOwner={isOwner} />
}
