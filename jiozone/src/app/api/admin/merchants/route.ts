import { NextRequest, NextResponse } from 'next/server'
import { getAdminSession } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { sendMail } from '@/lib/mailer'
import { merchantApprovedEmail } from '@/lib/emails/merchantApproved'
import { merchantRejectedEmail } from '@/lib/emails/merchantRejected'

export async function GET(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')
  const search = searchParams.get('search')

  const merchants = await prisma.merchant.findMany({
    where: {
      ...(status && status !== 'ALL' ? { status: status as any } : {}),
      ...(search ? {
        OR: [
          { storeName: { contains: search, mode: 'insensitive' } },
          { email:     { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
    },
    select: {
      id: true, storeName: true, email: true, category: true,
      subCategory: true, halalStatus: true, status: true,
      country: true, city: true, payoutMethod: true,
      createdAt: true, planExpiresAt: true,
      currentPlan: { select: { name: true, code: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(merchants.map(m => ({
    ...m,
    createdAt:     m.createdAt.toISOString(),
    planExpiresAt: m.planExpiresAt?.toISOString() ?? null,
  })))
}

export async function PATCH(req: NextRequest) {
  const session = await getAdminSession()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, status, reason } = await req.json()
  if (!id || !status) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  const merchant = await prisma.merchant.findUnique({
    where:  { id },
    select: { status: true, storeName: true, email: true, country: true, preferredLang: true },
  })
  if (!merchant) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const lang = (merchant.preferredLang ?? 'en') as 'en' | 'zh' | 'ms'

  await prisma.$transaction([
    prisma.merchant.update({ where: { id }, data: { status } }),
    prisma.merchantStatusLog.create({
      data: {
        merchantId: id,
        adminId:    session.adminId,
        fromStatus: merchant.status,
        toStatus:   status,
        reason:     reason || null,
      },
    }),
  ])

  if (status === 'ACTIVE' && merchant.status !== 'ACTIVE') {
    const plan = await prisma.subscriptionPlan.findFirst({
      where: { isDefaultTrial: true, status: 'ACTIVE', country: merchant.country ?? 'MY' },
    })
    if (plan) {
      const expiresAt = new Date(Date.now() + plan.durationDays * 86400000)
      await prisma.merchantSubscription.updateMany({
        where: { merchantId: id, status: { in: ['TRIALING', 'ACTIVE', 'EXPIRED'] } },
        data:  { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Re-approved' },
      })
      await prisma.merchantSubscription.create({
        data: { merchantId: id, planId: plan.id, status: 'TRIALING', startsAt: new Date(), expiresAt },
      })
      await prisma.merchant.update({
        where: { id },
        data:  { currentPlanId: plan.id, planExpiresAt: expiresAt },
      })
    }
    const email = merchantApprovedEmail(merchant.storeName, lang)
    sendMail({ to: merchant.email, subject: email.subject, html: email.html })
      .catch(err => console.error('[email/approve]', err))
  }

  if (status === 'REJECTED') {
    const email = merchantRejectedEmail(merchant.storeName, reason, lang)
    sendMail({ to: merchant.email, subject: email.subject, html: email.html })
      .catch(err => console.error('[email/reject]', err))
  }

  return NextResponse.json({ ok: true })
}
