// src/app/api/pay/request/route.ts
// User initiates a check-in request at a merchant
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getUserSession } from '@/lib/userAuth'
import { apiOk, apiError, validateBody } from '@/lib/apiHelper'
import { sendMerchantNotification } from '@/lib/notifications/send'

const schema = z.object({
  merchantId: z.string(),   // UUID or slug
  couponId:   z.string().uuid().optional(),
})

export async function POST(req: NextRequest) {
  // Must be logged in as user
  const auth = await getUserSession()
  if (!auth) return apiError('Please log in to continue', 401)

  const body = await validateBody(req, schema)
  if (body instanceof NextResponse) return body

  // Resolve merchant by UUID or slug
  const merchant = await prisma.merchant.findFirst({
    where: {
      OR: [
        { id:   body.merchantId },
        { slug: body.merchantId },
      ],
      status: 'ACTIVE',
    },
    select: {
      id:        true,
      storeName: true,
      slug:      true,
      status:    true,
    },
  })
  if (!merchant) return apiError('Store not found or not active', 404)

  // Cancel any existing PENDING scan for this user+merchant
  await prisma.pendingScan.updateMany({
    where: {
      merchantId: merchant.id,
      userId:     auth.userId,
      status:     'PENDING',
    },
    data: { status: 'CANCELLED' },
  })

  // Create new pending scan
  const scan = await prisma.pendingScan.create({
    data: {
      merchantId: merchant.id,
      userId:     auth.userId,
      couponId:   body.couponId ?? null,
      status:     'PENDING',
      expiresAt:  new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    },
  })

  // Notify merchant OWNER/MANAGER that a customer is waiting
  const user = await prisma.user.findUnique({
    where:  { id: auth.userId },
    select: { name: true },
  })
  sendMerchantNotification(merchant.id, 'NEW_SCAN', {
    customerName: user?.name ?? undefined,
    storeName:    merchant.storeName,
    couponUsed:   !!body.couponId,
  }).catch((e) => console.error('[notify] NEW_SCAN error:', e))

  return apiOk({
    scanId:     scan.id,
    merchantId: merchant.id,
    storeName:  merchant.storeName,
    expiresAt:  scan.expiresAt.toISOString(),
  }, 201)
}
