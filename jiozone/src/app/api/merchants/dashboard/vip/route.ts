// src/app/api/merchants/dashboard/vip/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireMerchantAuth, validateBody, apiOk, apiError, rateLimit, getIp } from '@/lib/apiHelper'
import { prisma } from '@/lib/prisma'

// ─── PUT: save VIP tiers + matrix ────────────────────────

const TierSchema = z.object({
  id:         z.string(),
  tierLevel:  z.number().int().min(1).max(3),
  tierName:   z.string().min(1).max(50),
  tierNameZh: z.string().max(50).optional().default(''),
  tierNameMs: z.string().max(50).optional().default(''),
  minSpent:   z.number().min(0),
  minVisits:  z.number().int().min(0),
})

const MatrixSchema = z.object({
  vipTierId: z.string().nullable(),
  peakPct:   z.number().int().min(0).max(100),
  normalPct: z.number().int().min(0).max(100),
  quietPct:  z.number().int().min(0).max(100),
})

const PutSchema = z.object({
  tiers:  z.array(TierSchema),
  matrix: z.array(MatrixSchema),
})

export async function PUT(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:vip-put`, 30, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth
  const { merchantId } = auth

  const body = await validateBody(req, PutSchema)
  if (body instanceof NextResponse) return body

  try {
    await prisma.$transaction(async (tx) => {
      // Upsert each VIP tier
      for (const tier of body.tiers) {
        await tx.merchantVipTier.upsert({
          where:  { id: tier.id },
          update: {
            tierName:   tier.tierName,
            tierNameZh: tier.tierNameZh || null,
            tierNameMs: tier.tierNameMs || null,
            minSpent:   tier.minSpent,
            minVisits:  tier.minVisits,
          },
          create: {
            id:         tier.id,
            merchantId,
            tierLevel:  tier.tierLevel,
            tierName:   tier.tierName,
            tierNameZh: tier.tierNameZh || null,
            tierNameMs: tier.tierNameMs || null,
            minSpent:   tier.minSpent,
            minVisits:  tier.minVisits,
            isActive:   true,
          },
        })
      }

      // Upsert discount matrix rows
      // Prisma doesn't support null in composite unique where — use findFirst + update/create
      for (const row of body.matrix) {
        if (row.vipTierId === null) {
          const existing = await tx.merchantDiscountMatrix.findFirst({
            where: { merchantId, vipTierId: null },
          })
          if (existing) {
            await tx.merchantDiscountMatrix.update({
              where: { id: existing.id },
              data:  { peakPct: row.peakPct, normalPct: row.normalPct, quietPct: row.quietPct },
            })
          } else {
            await tx.merchantDiscountMatrix.create({
              data: { merchantId, vipTierId: null, peakPct: row.peakPct, normalPct: row.normalPct, quietPct: row.quietPct },
            })
          }
        } else {
          await tx.merchantDiscountMatrix.upsert({
            where:  { merchantId_vipTierId: { merchantId, vipTierId: row.vipTierId } },
            update: { peakPct: row.peakPct, normalPct: row.normalPct, quietPct: row.quietPct },
            create: { merchantId, vipTierId: row.vipTierId, peakPct: row.peakPct, normalPct: row.normalPct, quietPct: row.quietPct },
          })
        }
      }
    })

    return apiOk({ ok: true })
  } catch (err) {
    console.error('[vip-put]', err)
    return apiError('Internal server error', 500)
  }
}

// ─── POST: seed from Admin Defaults ──────────────────────
// Reads DEFAULT_VIP_TIER + DEFAULT_MATRIX from Lookup table
// and creates the merchant's tiers + matrix if they don't exist yet.
// If tiers already exist, does nothing (idempotent check first).

export async function POST(req: NextRequest) {
  const ip = getIp(req)
  const rl = rateLimit(`${ip}:vip-seed`, 10, 60 * 1000)
  if (rl instanceof NextResponse) return rl

  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth
  const { merchantId } = auth

  try {
    // Check if merchant already has tiers
    const existing = await prisma.merchantVipTier.count({ where: { merchantId } })
    if (existing > 0) {
      return apiError('VIP tiers already exist. Use PUT to update them.', 409)
    }

    // Read Admin defaults from Lookup table
    const [tierLookups, matrixLookups] = await Promise.all([
      prisma.lookup.findMany({
        where:   { type: 'DEFAULT_VIP_TIER', isActive: true },
        orderBy: { code: 'asc' },  // TIER_1, TIER_2, TIER_3
      }),
      prisma.lookup.findMany({
        where:   { type: 'DEFAULT_MATRIX', isActive: true },
        orderBy: { code: 'asc' },  // MATRIX_0 (nonVIP), MATRIX_1, MATRIX_2, MATRIX_3
      }),
    ])

    // Fallback defaults if Admin hasn't set them yet
    const defaultTiers = [
      { tierLevel: 1, tierName: 'Bronze', tierNameZh: '铜牌', tierNameMs: 'Gangsa', minSpent: 200, minVisits: 5 },
      { tierLevel: 2, tierName: 'Silver', tierNameZh: '银牌', tierNameMs: 'Perak',  minSpent: 500, minVisits: 15 },
      { tierLevel: 3, tierName: 'Gold',   tierNameZh: '金牌', tierNameMs: 'Emas',   minSpent: 1000, minVisits: 30 },
    ]

    const defaultMatrix = [
      { code: 'MATRIX_0', peakPct: 0,  normalPct: 0,  quietPct: 0  },  // non-VIP
      { code: 'MATRIX_1', peakPct: 0,  normalPct: 5,  quietPct: 8  },  // tier 1
      { code: 'MATRIX_2', peakPct: 0,  normalPct: 8,  quietPct: 12 },  // tier 2
      { code: 'MATRIX_3', peakPct: 5,  normalPct: 10, quietPct: 15 },  // tier 3
    ]

    // Parse lookup JSON or use hardcoded fallback
    const parsedTiers = tierLookups.length === 3
      ? tierLookups.map((l, i) => {
          try {
            const d = JSON.parse(l.name)
            return { ...defaultTiers[i], ...d }
          } catch {
            return defaultTiers[i]
          }
        })
      : defaultTiers

    const parsedMatrix = matrixLookups.length === 4
      ? matrixLookups.map((l, i) => {
          try {
            const d = JSON.parse(l.name)
            return { ...defaultMatrix[i], ...d }
          } catch {
            return defaultMatrix[i]
          }
        })
      : defaultMatrix

    // Create in transaction
    await prisma.$transaction(async (tx) => {
      // Create 3 VIP tiers sequentially (Promise.all not safe inside interactive tx)
      const createdTiers: { id: string }[] = []
      for (const tier of parsedTiers) {
        const created = await tx.merchantVipTier.create({
          data: {
            merchantId,
            tierLevel:  tier.tierLevel,
            tierName:   tier.tierName,
            tierNameZh: tier.tierNameZh,
            tierNameMs: tier.tierNameMs,
            minSpent:   tier.minSpent,
            minVisits:  tier.minVisits,
            isActive:   true,
          },
        })
        createdTiers.push(created)
      }

      // Ensure non-VIP matrix row exists
      // Prisma doesn't support null in composite unique where — use findFirst + create/update
      const nonVipRow = await tx.merchantDiscountMatrix.findFirst({
        where: { merchantId, vipTierId: null },
      })
      if (nonVipRow) {
        await tx.merchantDiscountMatrix.update({
          where: { id: nonVipRow.id },
          data:  { peakPct: parsedMatrix[0].peakPct, normalPct: parsedMatrix[0].normalPct, quietPct: parsedMatrix[0].quietPct },
        })
      } else {
        await tx.merchantDiscountMatrix.create({
          data: { merchantId, vipTierId: null, peakPct: parsedMatrix[0].peakPct, normalPct: parsedMatrix[0].normalPct, quietPct: parsedMatrix[0].quietPct },
        })
      }

      // Create matrix rows for each tier
      for (let i = 0; i < createdTiers.length; i++) {
        const m = parsedMatrix[i + 1] ?? defaultMatrix[i + 1]
        await tx.merchantDiscountMatrix.upsert({
          where:  { merchantId_vipTierId: { merchantId, vipTierId: createdTiers[i].id } },
          update: { peakPct: m.peakPct, normalPct: m.normalPct, quietPct: m.quietPct },
          create: { merchantId, vipTierId: createdTiers[i].id, peakPct: m.peakPct, normalPct: m.normalPct, quietPct: m.quietPct },
        })
      }

      return createdTiers
    })

    return apiOk({ ok: true, seeded: true }, 201)
  } catch (err) {
    console.error('[vip-seed]', err)
    return apiError('Internal server error', 500)
  }
}
