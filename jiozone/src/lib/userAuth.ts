// src/lib/userAuth.ts
import { getServerSession } from 'next-auth'
import { authOptions } from './authOptions'
import { NextResponse } from 'next/server'

export interface UserSession {
  userId: string
  email:  string
  name:   string
  tier:   string
}

export async function getUserSession(): Promise<UserSession | null> {
  const session = await getServerSession(authOptions)
  const user    = session?.user as any
  if (!user?.userId || user?.role !== 'USER') return null
  return {
    userId: user.userId,
    email:  user.email ?? '',
    name:   user.name  ?? '',
    tier:   user.userTier ?? 'STARTER',
  }
}

export async function requireUserSession(): Promise<UserSession | NextResponse> {
  const session = await getUserSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return session
}
