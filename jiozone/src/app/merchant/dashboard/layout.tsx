import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import { LangProvider }     from '@/lib/i18n/useLang'
import DashboardShell       from './DashboardShell'
import PageTransition       from '@/components/layout/PageTransition'
import type { LangKey }     from '@/lib/i18n/translations'


export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)
  if (!session?.user) redirect('/merchant/login')

  const user = session.user as any

  // v11: use merchantUserId (MerchantUser) not merchantId (Merchant)
  if (!user.merchantUserId) redirect('/merchant/login')

  const merchant = await prisma.merchant.findUnique({
    where:  { id: user.merchantId },
    select: {
      id:             true,
      storeName:      true,
      status:         true,
      creditBalance:  true,
      lowCreditAlert: true,
      preferredLang:  true,
      photos: {
        where:  { type: 'LOGO' },
        take:   1,
        select: { url: true },
      },
    },
  })

  if (!merchant) redirect('/merchant/login')

  const shellMerchant = {
    merchantId:     merchant.id,
    merchantUserId: user.merchantUserId,
    merchantRole:   user.merchantRole ?? 'CASHIER',
    storeName:      merchant.storeName,
    status:         merchant.status,
    creditBalance:  Number(merchant.creditBalance),
    lowCreditAlert: Number(merchant.lowCreditAlert),
    logoUrl:        merchant.photos[0]?.url ?? null,
  }

  return (
    <LangProvider initialLang={merchant.preferredLang as LangKey}>
      <DashboardShell merchant={shellMerchant}>
        <PageTransition>
          {children}
        </PageTransition>
      </DashboardShell>
    </LangProvider>
  )
}
