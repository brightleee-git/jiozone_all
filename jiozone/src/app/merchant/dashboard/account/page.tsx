// src/app/merchant/dashboard/account/page.tsx
import { redirect }    from 'next/navigation'
import { prisma }      from '@/lib/prisma'
import { requireMerchantSession } from '@/lib/auth'
import AccountClient   from './AccountClient'

export default async function AccountPage() {
  const session = await requireMerchantSession()

  // Load current user's profile
  const merchantUser = await prisma.merchantUser.findUnique({
    where:  { id: session.merchantUserId },
    select: { id: true, name: true, email: true, role: true },
  })
  if (!merchantUser) redirect('/merchant/login')

  // OWNER: also load all staff for this merchant
  const staff = session.merchantRole === 'OWNER'
    ? await prisma.merchantUser.findMany({
        where:   { merchantId: session.merchantId },
        select:  {
          id:       true,
          name:     true,
          email:    true,
          role:     true,
          isActive: true,
          lastLoginAt: true,
        },
        orderBy: { role: 'asc' },
      })
    : []

  return (
    <AccountClient
      currentUser={{
        id:    merchantUser.id,
        name:  merchantUser.name,
        email: merchantUser.email,
        role:  merchantUser.role,
      }}
      staff={staff.map(s => ({
        id:          s.id,
        name:        s.name,
        email:       s.email,
        role:        s.role,
        isActive:    s.isActive,
        lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
      }))}
      isOwner={session.merchantRole === 'OWNER'}
    />
  )
}
