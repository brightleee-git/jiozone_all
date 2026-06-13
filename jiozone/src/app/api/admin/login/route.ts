import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'

// DELETE — sign out (handled by NextAuth /api/auth/signout but kept for compatibility)
export async function DELETE() {
  return NextResponse.json({ ok: true })
}
