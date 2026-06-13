// src/app/api/admin/defaults/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z }                         from 'zod'
import { requireAdminSession }       from '@/lib/adminAuth'
import { prisma }                    from '@/lib/prisma'

const ScenarioEnum = z.enum(['PEAK', 'NORMAL', 'QUIET', 'CLOSED'])

const BodySchema = z.object({
  schedule: z.object({
    weekday: z.record(z.string(), ScenarioEnum),
    weekend: z.record(z.string(), ScenarioEnum),
  }),
  tiers: z.array(z.object({
    tierLevel: z.number().int().min(1).max(10),
    tierName:  z.string().min(1).max(50),
    minSpent:  z.number().min(0),
    minVisits: z.number().int().min(0),
  })),
  matrix: z.array(z.object({
    tierLevel:  z.number().int().min(0),
    tierName:   z.string(),
    peakPct:    z.number().int().min(0).max(100),
    normalPct:  z.number().int().min(0).max(100),
    quietPct:   z.number().int().min(0).max(100),
  })),
  userTiers: z.array(z.object({
    tier:            z.string(),
    tierName:        z.string().min(1).max(50),
    minSpent:        z.number().min(0),
    slotCount:       z.number().int().min(1).max(100),
    shareClaimLimit: z.number().int().min(1).max(1000000),
    expiryDelayDays: z.number().int().min(0).max(365),
  })),
  siteConfig: z.object({
    couponCancelEnabled: z.boolean(),
  }),
})

export async function PUT(req: NextRequest) {
  // Admin-only
  try { await requireAdminSession() }
  catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const body   = await req.json()
  const parsed = BodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const { schedule, tiers, matrix, userTiers, siteConfig } = parsed.data

  // Upsert all defaults in a transaction
  await prisma.$transaction(async tx => {

    // ── Schedule template ──
    for (const [code, templateObj] of [
      ['WEEKDAY',    schedule.weekday],
      ['WEEKEND_PH', schedule.weekend],
    ] as const) {
      await tx.lookup.upsert({
        where:  { type_code_country_lang: { type: 'DEFAULT_SCHEDULE', code, country: 'MY', lang: 'en' } },
        update: { name: JSON.stringify(templateObj), isActive: true },
        create: { type: 'DEFAULT_SCHEDULE', code, country: 'MY', lang: 'en', name: JSON.stringify(templateObj), isActive: true, sortOrder: 0 },
      })
    }

    // ── VIP tiers ──
    // Delete old, insert new
    await tx.lookup.deleteMany({ where: { type: 'DEFAULT_VIP_TIER', country: 'MY', lang: 'en' } })
    for (const tier of tiers) {
      await tx.lookup.create({
        data: {
          type:      'DEFAULT_VIP_TIER',
          code:      `TIER_${tier.tierLevel}`,
          country:   'MY',
          lang:      'en',
          name:      JSON.stringify(tier),
          isActive:  true,
          sortOrder: tier.tierLevel,
        },
      })
    }

    // ── Discount matrix ──
    await tx.lookup.deleteMany({ where: { type: 'DEFAULT_MATRIX', country: 'MY', lang: 'en' } })
    for (const row of matrix) {
      await tx.lookup.create({
        data: {
          type:      'DEFAULT_MATRIX',
          code:      `MATRIX_${row.tierLevel}`,
          country:   'MY',
          lang:      'en',
          name:      JSON.stringify(row),
          isActive:  true,
          sortOrder: row.tierLevel,
        },
      })
    }

    // ── User tier config ──
    await tx.lookup.deleteMany({ where: { type: 'USER_TIER_CONFIG', country: 'MY', lang: 'en' } })
    const TIER_ORDER = ['STARTER', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM']
    for (const ut of userTiers) {
      await tx.lookup.create({
        data: {
          type:      'USER_TIER_CONFIG',
          code:      ut.tier,
          country:   'MY',
          lang:      'en',
          name:      JSON.stringify(ut),
          isActive:  true,
          sortOrder: TIER_ORDER.indexOf(ut.tier),
        },
      })
    }

    // ── Site config feature flags ──
    await tx.lookup.upsert({
      where:  { type_code_country_lang: { type: 'SITE_CONFIG', code: 'COUPON_CANCEL', country: 'MY', lang: 'en' } },
      update: { isActive: siteConfig.couponCancelEnabled },
      create: { type: 'SITE_CONFIG', code: 'COUPON_CANCEL', country: 'MY', lang: 'en', name: 'coupon_cancel', isActive: siteConfig.couponCancelEnabled, sortOrder: 0 },
    })
  })

  return NextResponse.json({ ok: true })
}

export async function GET(req: NextRequest) {
  try { await requireAdminSession() }
  catch { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const lookups = await prisma.lookup.findMany({
    where:   { type: { in: ['DEFAULT_SCHEDULE', 'DEFAULT_VIP_TIER', 'DEFAULT_MATRIX', 'USER_TIER_CONFIG'] }, country: 'MY', lang: 'en', isActive: true },
    orderBy: { sortOrder: 'asc' },
  })

  return NextResponse.json(lookups)
}
