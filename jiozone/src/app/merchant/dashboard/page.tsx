import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import OverviewClient from './OverviewClient'

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')

  const user       = session.user as any
  const merchantId = user.merchantId

  const merchant = await prisma.merchant.findUnique({
    where:  { id: merchantId },
    select: {
      storeName:     true,
      status:        true,
      halalStatus:   true,
      address:       true,
      contactNumber: true,
      descriptionEn: true,
      creditBalance: true,
      currency:      true,
      photos: {
        where:  { type: 'LOGO' },
        take:   1,
        select: { url: true },
      },
    },
  })

  if (!merchant) redirect('/merchant/login')

  return (
    <OverviewClient
      merchant={{
        storeName:     merchant.storeName,
        status:        merchant.status,
        halalStatus:   merchant.halalStatus,
        address:       merchant.address,
        contactNumber: merchant.contactNumber,
        descriptionEn: merchant.descriptionEn ?? null,
        creditBalance: Number(merchant.creditBalance),
        currency:      merchant.currency as 'MYR' | 'SGD',
        logoUrl:       merchant.photos[0]?.url ?? null,
      }}
    />
  )
}
