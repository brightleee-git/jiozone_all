import { getServerSession } from 'next-auth'
import { redirect }         from 'next/navigation'
import { authOptions }      from '@/lib/authOptions'
import { prisma }           from '@/lib/prisma'
import UserProfileClient    from './UserProfileClient'

export default async function UserProfilePage() {
  const session = await getServerSession(authOptions)
  const token   = session?.user as any
  if (!token?.userId) redirect('/user/login')

  const user = await prisma.user.findUnique({
    where:  { id: token.userId },
    select: { id: true, name: true, email: true, avatarUrl: true, birthday: true },
  })
  if (!user) redirect('/user/login')

  return (
    <UserProfileClient
      user={{
        id:        user.id,
        name:      user.name,
        email:     user.email,
        avatarUrl: user.avatarUrl,
        birthday:  user.birthday ? user.birthday.toISOString().split('T')[0] : null,
      }}
    />
  )
}
