import { SignJWT } from 'jose'

/**
 * Signs a lightweight HS256 JWT for Supabase Realtime authentication.
 *
 * WHY A SEPARATE TOKEN:
 * NextAuth uses JWE (A256GCM encrypted JWT) which Supabase cannot parse.
 * Supabase expects a standard JWS (HS256 signed JWT).
 * Solution: keep NextAuth untouched, issue a separate "entry pass" for Realtime only.
 *
 * This token is intentionally minimal — it only carries what Supabase needs:
 * - sub:        required by Supabase JWT spec
 * - role:       'authenticated' tells Supabase this is a logged-in user
 * - merchantId: used in Realtime channel filters (e.g. only receive own scans)
 *
 * Expiry: 1 hour (client should re-fetch via /api/auth/supabase-token before expiry)
 *
 * Supabase Dashboard config:
 *   Settings → API → JWT Secret = same value as NEXTAUTH_SECRET
 */
export async function getSupabaseToken(merchantId: string): Promise<string> {
  const secret = new TextEncoder().encode(process.env.NEXTAUTH_SECRET)

  return new SignJWT({
    sub:        merchantId,
    role:       'authenticated',
    merchantId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secret)
}
