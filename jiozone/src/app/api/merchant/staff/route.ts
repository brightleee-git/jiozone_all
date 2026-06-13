// src/app/api/merchant/staff/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireMerchantAuth, validateBody, apiOk, apiError } from '@/lib/apiHelper'
import bcrypt from 'bcryptjs'

const createSchema = z.object({
  name:     z.string().min(1).max(100),
  email:    z.string().email(),
  role:     z.enum(['MANAGER', 'CASHIER']),
  password: z.string().min(8),
})

// GET /api/merchant/staff — list all staff for this merchant
export async function GET(req: NextRequest) {
  const auth = await requireMerchantAuth('OWNER')
  if (auth instanceof NextResponse) return auth

  const staff = await prisma.merchantUser.findMany({
    where:   { merchantId: auth.merchantId },
    select:  {
      id:          true,
      name:        true,
      email:       true,
      role:        true,
      isActive:    true,
      lastLoginAt: true,
    },
    orderBy: { role: 'asc' },
  })

  return apiOk({ staff })
}

// POST /api/merchant/staff — add new staff (OWNER only)
export async function POST(req: NextRequest) {
  const auth = await requireMerchantAuth('OWNER')
  if (auth instanceof NextResponse) return auth

  const body = await validateBody(req, createSchema)
  if (body instanceof NextResponse) return body

  // Check email not already used in this merchant
  const existing = await prisma.merchantUser.findUnique({
    where: { merchantId_email: { merchantId: auth.merchantId, email: body.email.toLowerCase() } },
  })
  if (existing) return apiError('Email already exists for this store', 409)

  const passwordHash = await bcrypt.hash(body.password, 12)

  const newStaff = await prisma.merchantUser.create({
    data: {
      merchantId:   auth.merchantId,
      email:        body.email.toLowerCase(),
      passwordHash,
      name:         body.name,
      role:         body.role,
      isActive:     true,
    },
    select: {
      id:          true,
      name:        true,
      email:       true,
      role:        true,
      isActive:    true,
      lastLoginAt: true,
    },
  })

  // Log event
  await prisma.eventLog.create({
    data: {
      entityType: 'MERCHANT_USER',
      entityId:   newStaff.id,
      event:      'STAFF_ADDED',
      actorType:  'MERCHANT_USER',
      actorId:    auth.merchantUserId,
      payload:    { name: newStaff.name, email: newStaff.email, role: newStaff.role },
    },
  })

  return apiOk({ staff: { ...newStaff, lastLoginAt: null } }, 201)
}
