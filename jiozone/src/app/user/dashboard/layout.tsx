import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import { LangProvider }     from '@/lib/i18n/useLang'
import UserDashboardShell   from './UserDashboardShell'
import PageTransition       from '@/components/layout/PageTransition'

export default async function UserDashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any

  if (!token?.userId || token?.role !== 'USER') redirect('/user/login')

  const user = await prisma.user.findUnique({
    where:  { id: token.userId },
    select: { id: true, name: true, email: true, tier: true },
  })

  if (!user) redirect('/user/login')

  return (
    <LangProvider>
      <UserDashboardShell user={user}>
        <PageTransition>
          {children}
        </PageTransition>
      </UserDashboardShell>
    </LangProvider>
  )
}
