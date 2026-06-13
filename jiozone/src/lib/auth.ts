// src/lib/auth.ts
import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'

export interface MerchantSession {
  merchantUserId: string   // MerchantUser.id
  merchantId:     string   // Merchant.id
  merchantRole:   string   // OWNER | MANAGER | CASHIER
  email:          string
  name:           string
  status:         string
  country:        string
  currency:       string
}

export async function getMerchantSession(): Promise<MerchantSession | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  const user = session.user as any
  if (user.role !== 'MERCHANT' || !user.merchantUserId) return null
  return {
    merchantUserId: user.merchantUserId,
    merchantId:     user.merchantId,
    merchantRole:   user.merchantRole ?? 'CASHIER',
    email:          user.email    ?? '',
    name:           user.name     ?? '',
    status:         user.status   ?? '',
    country:        user.country  ?? 'MY',
    currency:       user.currency ?? 'MYR',
  }
}

/**
 * Require merchant session. Optionally enforce a minimum role.
 *
 * Role hierarchy: OWNER > MANAGER > CASHIER
 *
 * Usage:
 *   // Any logged-in merchant staff
 *   const session = await requireMerchantSession()
 *
 *   // Manager or above
 *   const session = await requireMerchantSession('MANAGER')
 *
 *   // Owner only
 *   const session = await requireMerchantSession('OWNER')
 */
export async function requireMerchantSession(
  minRole?: 'OWNER' | 'MANAGER' | 'CASHIER'
): Promise<MerchantSession> {
  const session = await getMerchantSession()
  if (!session) redirect('/merchant/login')

  if (minRole) {
    const hierarchy = { OWNER: 3, MANAGER: 2, CASHIER: 1 }
    const userLevel = hierarchy[session.merchantRole as keyof typeof hierarchy] ?? 0
    const required  = hierarchy[minRole]
    if (userLevel < required) redirect('/merchant/dashboard')
  }

  return session
}

export async function getMerchantData(merchantId: string) {
  return prisma.merchant.findUnique({
    where:   { id: merchantId },
    include: { photos: true, discountRules: { where: { isActive: true } } },
  })
}
