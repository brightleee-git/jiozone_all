import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from './authOptions'

export interface AdminSession {
  adminId: string
  email:   string
  name:    string
  role:    string
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const user = session.user as any
  if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') return null
  return {
    adminId: user.adminId,
    email:   user.email  ?? '',
    name:    user.name   ?? '',
    role:    user.role,
  }
}

export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession()
  if (!session) redirect('/admin/login')
  return session
}
