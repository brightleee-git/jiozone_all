// src/app/api/merchants/dashboard/schedule/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z }                         from 'zod'
import { requireMerchantAuth, apiOk, apiError } from '@/lib/apiHelper'
import { prisma }                    from '@/lib/prisma'

const RowSchema = z.object({
  scheduleType: z.enum(['WEEKDAY', 'WEEKEND_PH']),
  dayOfWeek:    z.number().int(),
  hourSlot:     z.number().int().min(0).max(23),
  scenarioType: z.enum(['PEAK', 'NORMAL', 'QUIET', 'CLOSED']),
})

const BodySchema = z.object({
  rows: z.array(RowSchema).max(24 * 8),
})

export async function PUT(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth
  const { merchantId } = auth

  const body   = await req.json()
  const parsed = BodySchema.safeParse(body)
  if (!parsed.success) return apiError('Invalid body', 400)

  const { rows } = parsed.data

  await prisma.$transaction([
    prisma.merchantSchedule.deleteMany({ where: { merchantId } }),
    prisma.merchantSchedule.createMany({
      data: rows.map(r => ({
        merchantId,
        scheduleType: r.scheduleType,
        dayOfWeek:    r.dayOfWeek,
        hourSlot:     r.hourSlot,
        scenarioType: r.scenarioType,
      })),
    }),
  ])

  return apiOk({ ok: true })
}
