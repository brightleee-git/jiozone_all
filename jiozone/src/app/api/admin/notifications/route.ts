// src/app/api/admin/notifications/route.ts

import { NextResponse }        from 'next/server'
import { z }                   from 'zod'
import { requireAdminSession } from '@/lib/adminAuth'
import { prisma }              from '@/lib/prisma'
import { sendCustomNotification } from '@/lib/notifications/send'

// ── GET — list recipients with a registered FCM token ────
export async function GET(req: Request) {
  await requireAdminSession()

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') === 'merchant' ? 'merchant' : 'user'
  const q     = searchParams.get('q')?.trim() ?? ''

  if (type === 'user') {
    const users = await prisma.user.findMany({
      where: {
        fcmToken: { not: null },
        ...(q ? {
          OR: [
            { name:  { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        } : {}),
      },
      select: { id: true, name: true, email: true, tier: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
    return NextResponse.json({ items: users })
  }

  const merchantUsers = await prisma.merchantUser.findMany({
    where: {
      fcmToken: { not: null },
      ...(q ? {
        OR: [
          { name:  { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      } : {}),
    },
    select: {
      id: true, name: true, email: true, role: true,
      merchant: { select: { storeName: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return NextResponse.json({
    items: merchantUsers.map(mu => ({
      id:    mu.id,
      name:  mu.name,
      email: mu.email,
      role:  mu.role,
      store: mu.merchant.storeName,
    })),
  })
}

// ── POST — send a custom push notification ───────────────
const SendSchema = z.object({
  type:      z.enum(['user', 'merchant']),
  ids:       z.array(z.string()).min(1).max(100),
  title:     z.string().trim().min(1).max(100),
  body:      z.string().trim().min(1).max(500),
  actionUrl: z.string().trim().max(300).optional(),
})

export async function POST(req: Request) {
  await requireAdminSession()

  const parsed = SendSchema.safeParse(await req.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { type, ids, title, body, actionUrl } = parsed.data

  const results = await Promise.allSettled(ids.map(async id => {
    if (type === 'user') {
      const user = await prisma.user.findUnique({ where: { id }, select: { id: true } })
      if (!user) return { id, sent: false, reason: 'not_found' }
      return { id, ...await sendCustomNotification({ type: 'user', userId: id }, title, body, actionUrl ?? null) }
    }

    const mu = await prisma.merchantUser.findUnique({ where: { id }, select: { id: true, merchantId: true } })
    if (!mu) return { id, sent: false, reason: 'not_found' }
    return { id, ...await sendCustomNotification({ type: 'merchantUser', merchantUserId: id, merchantId: mu.merchantId }, title, body, actionUrl ?? null) }
  }))

  const items = results.map(r => r.status === 'fulfilled' ? r.value : { sent: false, reason: 'error' })
  const sentCount = items.filter((r: any) => r.sent).length

  return NextResponse.json({ ok: true, sentCount, total: ids.length, results: items })
}
