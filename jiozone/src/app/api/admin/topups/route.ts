// src/app/api/admin/topups/route.ts

import { NextResponse }          from 'next/server'
import { z }                     from 'zod'
import { requireAdminSession }   from '@/lib/adminAuth'   // ← fixed (was requireAdminAuth)
import { prisma }                from '@/lib/prisma'
import { sendMail }              from '@/lib/mailer'
import { topupApprovedEmail }    from '@/lib/emails/topupApproved'
import { topupRejectedEmail }    from '@/lib/emails/topupRejected'

// ── GET — list topups ─────────────────────────────────────
export async function GET(req: Request) {
  const admin = await requireAdminSession()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') ?? 'PENDING'
  const page   = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const limit  = 20
  const skip   = (page - 1) * limit

  const where = status === 'ALL' ? {} : { status }

  const [topups, total] = await Promise.all([
    prisma.creditTopup.findMany({
      where,
      include: {
        merchant: { select: { storeName: true, email: true } },
        invoice:  { select: { invoiceNo: true, paymentStatus: true, receiptUrl: true, bankRef: true } },
      },
      orderBy: { createdAt: 'asc' },
      skip,
      take: limit,
    }),
    prisma.creditTopup.count({ where }),
  ])

  return NextResponse.json({
    topups: topups.map(t => ({
      ...t,
      amount:      Number(t.amount),
      creditAdded: Number(t.creditAdded),
    })),
    total,
    page,
    limit,
  })
}

// ── PATCH — approve or reject ─────────────────────────────
const ActionSchema = z.object({
  topupId:        z.string(),
  action:         z.enum(['APPROVE', 'REJECT']),
  rejectedReason: z.string().max(500).optional(),
})

export async function PATCH(req: Request) {
  const admin = await requireAdminSession()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = ActionSchema.safeParse(await req.json())
  if (!body.success) {
    return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  }

  const { topupId, action, rejectedReason } = body.data

  const topup = await prisma.creditTopup.findUnique({
    where:   { id: topupId },
    include: {
      invoice:  true,
      merchant: { select: { email: true, storeName: true, preferredLang: true } },
    },
  })

  if (!topup) {
    return NextResponse.json({ error: 'Top-up not found' }, { status: 404 })
  }
  if (topup.status !== 'PENDING') {
    return NextResponse.json({ error: 'Already processed' }, { status: 409 })
  }

  const now  = new Date()
  const lang = (topup.merchant.preferredLang ?? 'en') as 'en' | 'zh' | 'ms'

  // ── APPROVE ──────────────────────────────────────────────
  if (action === 'APPROVE') {
    await prisma.$transaction(async (tx) => {
      await tx.creditTopup.update({
        where: { id: topupId },
        data: {
          status:      'APPROVED',
          approvedBy:  admin.adminId,
          approvedAt:  now,
          confirmedAt: now,
        },
      })

      if (topup.invoiceId) {
        await tx.invoice.update({
          where: { id: topup.invoiceId },
          data: {
            paymentStatus: 'PAID',
            paidAt:        now,
            approvedBy:    admin.adminId,
            approvedAt:    now,
          },
        })
      }

      // Add 100% of amount as Promotion Credits
      await tx.merchant.update({
        where: { id: topup.merchantId },
        data:  { creditBalance: { increment: topup.creditAdded } },
      })

      // Audit log
      await tx.creditTransaction.create({
        data: {
          merchantId:  topup.merchantId,
          type:        'CREDIT_TOPUP',
          amount:      topup.creditAdded,
          description: `Promotion Credits added — ${topup.invoice?.invoiceNo ?? topupId}`,
        },
      })

      // In-app notification
      await tx.notification.create({
        data: {
          merchantId: topup.merchantId,
          type:       'CREDIT_TOPUP',
          titleEn:    'Promotion Credits added',
          titleZh:    '推广积分已到账',
          bodyEn:     `${topup.invoice?.invoiceNo} approved — RM ${Number(topup.creditAdded).toFixed(2)} added.`,
          bodyZh:     `${topup.invoice?.invoiceNo} 已批准 — 已添加 RM ${Number(topup.creditAdded).toFixed(2)}。`,
          actionUrl:  '/merchant/dashboard/credit',
        },
      })
    })

    // Email merchant — fire-and-forget
    try {
      const emailContent = topupApprovedEmail(
        topup.merchant.storeName,
        topup.invoice?.invoiceNo ?? topupId,
        Number(topup.creditAdded),
        lang,
      )
      await sendMail({ to: topup.merchant.email, ...emailContent })
    } catch (err) {
      console.error('[topup approve] email failed:', err)
    }

    return NextResponse.json({ ok: true, action: 'APPROVED' })
  }

  // ── REJECT ───────────────────────────────────────────────
  await prisma.$transaction(async (tx) => {
    await tx.creditTopup.update({
      where: { id: topupId },
      data: {
        status:         'REJECTED',
        rejectedReason: rejectedReason ?? null,
        approvedBy:     admin.adminId,
        approvedAt:     now,
      },
    })

    if (topup.invoiceId) {
      await tx.invoice.update({
        where: { id: topup.invoiceId },
        data: {
          paymentStatus:  'FAILED',
          rejectedReason: rejectedReason ?? null,
          approvedBy:     admin.adminId,
          approvedAt:     now,
        },
      })
    }

    await tx.notification.create({
      data: {
        merchantId: topup.merchantId,
        type:       'CREDIT_TOPUP',
        titleEn:    'Credit request not approved',
        titleZh:    '充值申请未获批准',
        bodyEn:     `${topup.invoice?.invoiceNo ?? ''} was not approved. ${rejectedReason ?? 'Please contact support.'}`.trim(),
        bodyZh:     `${topup.invoice?.invoiceNo ?? ''} 未获批准。${rejectedReason ?? '请联系客服。'}`.trim(),
        actionUrl:  '/merchant/dashboard/credit',
      },
    })
  })

  // Email merchant — fire-and-forget
  try {
    const emailContent = topupRejectedEmail(
      topup.merchant.storeName,
      topup.invoice?.invoiceNo ?? topupId,
      rejectedReason ?? null,
      lang,
    )
    await sendMail({ to: topup.merchant.email, ...emailContent })
  } catch (err) {
    console.error('[topup reject] email failed:', err)
  }

  return NextResponse.json({ ok: true, action: 'REJECTED' })
}
