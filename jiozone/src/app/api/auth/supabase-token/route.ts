import { NextResponse }       from 'next/server'
import { getMerchantSession } from '@/lib/auth'
import { getSupabaseToken }   from '@/lib/supabaseToken'

/**
 * GET /api/auth/supabase-token
 *
 * Returns a short-lived HS256 JWT for Supabase Realtime authentication.
 * Only accessible by logged-in merchants.
 *
 * Usage (client-side):
 *   const { token } = await fetch('/api/auth/supabase-token').then(r => r.json())
 *   const supabase = createClient(url, anonKey, {
 *     global: { headers: { Authorization: `Bearer ${token}` } }
 *   })
 *
 * Token expires in 1 hour. Re-fetch before expiry for long-running sessions.
 * Admin users do not need this — Admin dashboard has no Realtime features.
 */
export async function GET() {
  const session = await getMerchantSession()

  if (!session?.merchantId) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    )
  }

  const token = await getSupabaseToken(session.merchantId)

  return NextResponse.json(
    { token },
    {
      headers: {
        // Don't cache — always return a fresh token
        'Cache-Control': 'no-store',
      },
    }
  )
}
