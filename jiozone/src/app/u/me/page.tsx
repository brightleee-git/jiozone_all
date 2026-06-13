// src/app/u/me/page.tsx
// Redirects logged-in user to their own profile /u/[userId]
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'

export default async function MePage() {
  const session  = await getServerSession(authOptions)
  const user     = session?.user as any

  if (!user?.userId || user?.role !== 'USER') {
    redirect('/user/login')
  }

  redirect('/user/dashboard')
}
