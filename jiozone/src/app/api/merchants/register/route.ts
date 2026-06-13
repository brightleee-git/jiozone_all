/**
 * POST /api/merchants/register
 * 公开 API — 无需 session
 *
 * v11: atomically creates Merchant + first MerchantUser (OWNER)
 * Same credentials — merchant logs in via merchant_users going forward.
 */
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { geocodeAddress } from '@/lib/geocoding'
import { COUNTRY_CONFIG } from '@/lib/countryConfig'
import { validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { generateUniqueSlug } from '@/lib/slug'
import { fetchMerchantSeedDefaults, applyMerchantSeedDefaults } from '@/lib/seedMerchantDefaults'
import bcrypt from 'bcryptjs'

const registerSchema = z.object({
  step1: z.object({
    email:           z.string().email(),
    password:        z.string().min(8),
    storeName:       z.string().min(1).max(100),
    category:        z.enum(['FNB', 'RETAIL']),
    subCategory:     z.string().optional(),
    contactNumber:   z.string().min(8).max(20),
    whatsappNumber:  z.string().optional(),
    address:         z.string().min(10),
    country:         z.string().default('MY'),
    state:           z.string().optional(),
    city:            z.string().optional(),
    halalStatus:     z.enum(['HALAL_MALAY_OWNER', 'HALAL_NON_MALAY_OWNER', 'NOT_HALAL']),
    payoutMethod:    z.enum(['DUITNOW', 'BANK_TRANSFER']).default('DUITNOW'),
    duitnowId:       z.string().optional(),
    bankName:        z.string().optional(),
    bankAccountNo:   z.string().optional(),
    bankAccountName: z.string().optional(),
  }),
})

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:register`, 10, 60 * 60 * 1000)
  if (rl) return rl

  const body = await validateBody(req, registerSchema)
  if (body instanceof NextResponse) return body

  const { step1 } = body

  try {
    // Check email uniqueness across both tables
    const [existingMerchant, existingUser] = await Promise.all([
      prisma.merchant.findUnique({
        where:  { email: step1.email.toLowerCase() },
        select: { id: true },
      }),
      prisma.merchantUser.findFirst({
        where:  { email: step1.email.toLowerCase() },
        select: { id: true },
      }),
    ])
    if (existingMerchant || existingUser) {
      return apiError('Email already registered', 409)
    }

    const passwordHash  = await bcrypt.hash(step1.password, 12)
    const geo           = await geocodeAddress(step1.address).catch(() => null)
    const country       = step1.country ?? 'MY'
    const countryConfig = COUNTRY_CONFIG[country as 'MY' | 'SG'] ?? COUNTRY_CONFIG.MY
    const slug          = await generateUniqueSlug(step1.storeName)

    // Atomic: create Merchant + first MerchantUser (OWNER) + seed defaults in one transaction
    const merchant = await prisma.$transaction(async (tx) => {
      // Fetch Admin Defaults inside tx before creating the merchant
      const seedDefaults = await fetchMerchantSeedDefaults(tx)

      const m = await tx.merchant.create({
        data: {
          email:           step1.email.toLowerCase(),
          passwordHash,                               // kept for legacy fallback
          storeName:       step1.storeName,
          slug,
          category:        step1.category,
          subCategory:     step1.subCategory    ?? null,
          contactNumber:   step1.contactNumber,
          whatsappNumber:  step1.whatsappNumber ?? null,
          address:         step1.address,
          country,
          state:           geo?.state     ?? step1.state ?? null,
          city:            geo?.city      ?? step1.city  ?? countryConfig.defaultCity,
          latitude:        geo?.latitude  ?? null,
          longitude:       geo?.longitude ?? null,
          halalStatus:     step1.halalStatus,
          payoutMethod:    step1.payoutMethod ?? 'DUITNOW',
          duitnowId:       step1.duitnowId       ?? null,
          bankName:        step1.bankName        ?? null,
          bankAccountNo:   step1.bankAccountNo   ?? null,
          bankAccountName: step1.bankAccountName ?? null,
          currency:        countryConfig.currency,
          timezone:        countryConfig.timezone,
          status:          'PENDING',
          preferredLang:   'en',
        },
      })

      // Create OWNER MerchantUser — same credentials as merchant account
      await tx.merchantUser.create({
        data: {
          merchantId:   m.id,
          email:        step1.email.toLowerCase(),
          passwordHash,
          name:         step1.storeName,   // owner name defaults to store name, can update in settings
          role:         'OWNER',
          isActive:     true,
        },
      })

      // Seed schedule, VIP tiers, and discount matrix from Admin Defaults
      await applyMerchantSeedDefaults(tx, m.id, seedDefaults)

      // Log event
      await tx.eventLog.create({
        data: {
          entityType: 'MERCHANT',
          entityId:   m.id,
          event:      'MERCHANT_REGISTERED',
          actorType:  'SYSTEM',
          payload:    {
            storeName: m.storeName,
            email:     m.email,
            country,
          },
        },
      })

      return m
    })

    return apiOk(
      { merchantId: merchant.id, storeName: merchant.storeName, slug: merchant.slug },
      201
    )
  } catch (err) {
    console.error('[register]', err)
    return apiError('Internal server error', 500)
  }
}
