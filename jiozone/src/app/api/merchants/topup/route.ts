/**
 * src/app/api/merchants/topup/route.ts
 *
 * GET  /api/merchants/topup  — list merchant's own top-ups (last 30)
 * POST /api/merchants/topup  — submit a new credit top-up request
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  requireMerchantAuth,
  validateBody,
  apiError,
  apiOk,
  rateLimit,
  getIp,
} from '@/lib/apiHelper'

// ─── Schema ───────────────────────────────────────────────

const TopupSchema = z.object({
  amount:     z.number().min(10, 'Minimum top-up is RM 10'),
  bankRef:    z.string().max(100).optional(),
  receiptUrl: z.string().url().optional(),
})

// ─── GET — list top-ups ───────────────────────────────────

export async function GET(req: NextRequest) {
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  const topups = await prisma.creditTopup.findMany({
    where:   { merchantId: auth.merchantId },
    include: {
      invoice: { select: { id: true, invoiceNo: true, paymentStatus: true } },
    },
    orderBy: { createdAt: 'desc' },
    take:    30,
  })

  return apiOk({
    topups: topups.map(t => ({
      id:             t.id,
      amount:         Number(t.amount),
      creditAdded:    Number(t.creditAdded),
      status:         t.status,
      gateway:        t.gateway,
      receiptUrl:     t.receiptUrl,
      bankRef:        t.bankRef,
      rejectedReason: t.rejectedReason,
      createdAt:      t.createdAt.toISOString(),
      approvedAt:     t.approvedAt?.toISOString() ?? null,
      invoiceNo:      t.invoice?.invoiceNo        ?? null,
      invoiceId:      t.invoice?.id               ?? null,
      paymentStatus:  t.invoice?.paymentStatus    ?? null,
    })),
  })
}

// ─── POST — create top-up request ────────────────────────

export async function POST(req: NextRequest) {
  // Auth
  const auth = await requireMerchantAuth()
  if (auth instanceof NextResponse) return auth

  // Rate limit — max 5 requests per hour per merchant
  const rl = rateLimit(`topup:${auth.merchantId}`, 5, 60 * 60 * 1000)
  if (rl instanceof NextResponse) return rl

  // Validate body
  const body = await validateBody(req, TopupSchema)
  if (body instanceof NextResponse) return body

  const { amount, bankRef, receiptUrl } = body

  try {
    // Generate invoice number via PostgreSQL function
    const seqResult = await prisma.$queryRaw<{ invoice_no: string }[]>`
      SELECT next_invoice_no() AS invoice_no
    `
    const invoiceNo = seqResult[0]?.invoice_no
    if (!invoiceNo) throw new Error('Failed to generate invoice number')

    // Create CreditTopup + Invoice in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create invoice first
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          merchantId:    auth.merchantId,
          type:          'CREDIT_TOPUP',
          subtotal:      amount,
          transactionFee: 0,
          total:         amount,
          currency:      auth.currency,
          paymentMethod: 'OFFLINE',
          paymentStatus: 'PENDING',
          receiptUrl:    receiptUrl ?? null,
          bankRef:       bankRef    ?? null,
        },
      })

      // 2. Create credit topup linked to invoice
      // 100% of amount credited (see schema comments)
      const topup = await tx.creditTopup.create({
        data: {
          merchantId:  auth.merchantId,
          invoiceId:   invoice.id,
          amount,
          creditAdded: amount,          // 100% — no split
          payoutMethod: 'BANK_TRANSFER',
          gateway:     'OFFLINE',
          receiptUrl:  receiptUrl ?? null,
          bankRef:     bankRef    ?? null,
          status:      'PENDING',
        },
      })

      // 3. Update invoice refId to point to topup
      await tx.invoice.update({
        where: { id: invoice.id },
        data:  { refId: topup.id },
      })

      return { topup, invoice }
    })

    return apiOk({
      topupId:   result.topup.id,
      invoiceId: result.invoice.id,
      invoiceNo: result.invoice.invoiceNo,
    }, 201)

  } catch (err: any) {
    console.error('[topup/POST]', err)
    return apiError('Failed to submit top-up request. Please try again.', 500)
  }
}
