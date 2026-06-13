// src/app/user/dashboard/coupons/page.tsx
import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import UserCouponsClient, { type SerializedCoupon } from './UserCouponsClient'

export default async function UserCouponsPage() {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any
  if (!token?.userId || token?.role !== 'USER') redirect('/user/login')
  const userId = token.userId as string

  const now = new Date()

  const [user, coupons, cancelFlag] = await Promise.all([
    prisma.user.findUnique({
      where:  { id: userId },
      select: { couponSlots: true },
    }),
    prisma.coupon.findMany({
      where:   { buyerId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        merchant: {
          select: {
            storeName:   true,
            storeNameZh: true,
            storeNameMs: true,
            slug:        true,
            city:        true,
            photos: {
              where:  { type: 'LOGO' },
              take:   1,
              select: { url: true },
            },
          },
        },
        sharer: {
          select: { name: true },
        },
      },
    }),
    prisma.lookup.findFirst({
      where:  { type: 'SITE_CONFIG', code: 'COUPON_CANCEL' },
      select: { isActive: true },
    }),
  ])

  if (!user) redirect('/user/login')

  // default: enabled when no record exists
  const cancelEnabled = !cancelFlag || cancelFlag.isActive

  // Count used slots: ACTIVE coupons + EXPIRED ones with active slot penalty
  const usedSlots = coupons.filter(c =>
    c.status === 'ACTIVE' ||
    (c.status === 'EXPIRED' && c.slotDisabledUntil && c.slotDisabledUntil > now)
  ).length

  const serialized: SerializedCoupon[] = coupons.map(c => ({
    id:                c.id,
    discountPct:       c.discountPct,
    status:            c.status as 'ACTIVE' | 'USED' | 'EXPIRED' | 'TRANSFERRED',
    expiresAt:         c.expiresAt.toISOString(),
    usedAt:            c.usedAt?.toISOString()            ?? null,
    slotDisabledUntil: c.slotDisabledUntil?.toISOString() ?? null,
    createdAt:         c.createdAt.toISOString(),
    sharerName:        c.sharer.name ?? null,
    merchant: {
      storeName:   c.merchant.storeName,
      storeNameZh: c.merchant.storeNameZh,
      storeNameMs: c.merchant.storeNameMs,
      slug:        c.merchant.slug,
      city:        c.merchant.city,
      logoUrl:     c.merchant.photos[0]?.url ?? null,
    },
  }))

  return (
    <UserCouponsClient
      couponSlots={user.couponSlots}
      usedSlots={usedSlots}
      coupons={serialized}
      cancelEnabled={cancelEnabled}
    />
  )
}
