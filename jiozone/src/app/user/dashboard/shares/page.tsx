import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import UserSharesClient     from './UserSharesClient'

export default async function UserSharesPage() {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any
  if (!token?.userId) redirect('/user/login')

  const customers = await prisma.merchantCustomer.findMany({
    where:   { userId: token.userId },
    orderBy: { lastVisit: 'desc' },
    select: {
      visitCount: true,
      lastVisit:  true,
      merchant: {
        select: {
          id:          true,
          slug:        true,
          storeName:   true,
          storeNameZh: true,
          storeNameMs: true,
          city:        true,
          photos: {
            where:  { type: 'LOGO' },
            take:   1,
            select: { url: true },
          },
        },
      },
    },
  })

  const data = customers.map(c => ({
    visitCount:  c.visitCount,
    lastVisit:   c.lastVisit?.toISOString() ?? null,
    merchantId:  c.merchant.id,
    slug:        c.merchant.slug ?? '',
    storeName:   c.merchant.storeName,
    storeNameZh: c.merchant.storeNameZh,
    storeNameMs: c.merchant.storeNameMs,
    city:        c.merchant.city,
    logoUrl:     c.merchant.photos[0]?.url ?? null,
  }))

  return <UserSharesClient userId={token.userId} merchants={data} />
}
