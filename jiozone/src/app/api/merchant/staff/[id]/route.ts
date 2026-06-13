// src/app/api/merchant/staff/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'

const patchSchema = z.object({
  role:     z.enum(['MANAGER', 'CASHIER']).optional(),
  isActive: z.boolean().optional(),
}).refine(d => d.role !== undefined || d.isActive !== undefined, {
  message: 'Provide role or isActive',
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireMerchantAuth('OWNER')
  if (auth instanceof NextResponse) return auth

  const { id } = await params

  const body = await validateBody(req, patchSchema)
  if (body instanceof NextResponse) return body

  // Verify this staff belongs to this merchant and is not OWNER
  const target = await prisma.merchantUser.findUnique({
    where:  { id },
    select: { merchantId: true, role: true },
  })

  if (!target)                              return apiError('Not found', 404)
  if (target.merchantId !== auth.merchantId) return apiError('Forbidden', 403)
  if (target.role === 'OWNER')              return apiError('Cannot modify owner account', 403)

  const updated = await prisma.merchantUser.update({
    where: { id },
    data:  {
      ...(body.role     !== undefined && { role:     body.role     }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
    },
    select: {
      id:       true,
      name:     true,
      email:    true,
      role:     true,
      isActive: true,
    },
  })

  // Log event
  const event = body.isActive !== undefined
    ? (body.isActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED')
    : 'STAFF_ROLE_CHANGED'

  await prisma.eventLog.create({
    data: {
      entityType: 'MERCHANT_USER',
      entityId:   id,
      event,
      actorType:  'MERCHANT_USER',
      actorId:    auth.merchantUserId,
      payload:    { ...body },
    },
  })

  return apiOk({ staff: updated })
}
