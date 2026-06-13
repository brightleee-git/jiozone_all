'use client'
// src/app/merchant/dashboard/credit/invoice/[invoiceId]/InvoiceClient.tsx
//
// Fullscreen overlay (covers DashboardShell entirely).
// Entrance: opacity + scale + slide-up  (260ms ease-out-expo)
// Exit:     opacity + scale + slide-down (200ms ease-in) → back()
// Loading:  skeleton that mirrors the invoice layout

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  ArrowLeft, Printer, CheckCircle2, Clock, XCircle,
} from 'lucide-react'

interface InvoiceProps {
  invoice: {
    id:             string
    invoiceNo:      string
    type:           string
    subtotal:       number
    transactionFee: number
    total:          number
    currency:       string
    paymentMethod:  string
    paymentStatus:  string
    paidAt:         string | null
    receiptUrl:     string | null
    bankRef:        string | null
    rejectedReason: string | null
    approvedAt:     string | null
    createdAt:      string
  }
  merchant: {
    storeName:     string
    contactNumber: string
    address:       string
    city:          string
    state:         string
    country:       string
    currency:      'MYR' | 'SGD'
  }
}

const BANK_NAME    = process.env.NEXT_PUBLIC_BANK_NAME    ?? 'Alliance Bank'
const BANK_ACCOUNT = process.env.NEXT_PUBLIC_BANK_ACCOUNT ?? 'Face One Enterprise'
const BANK_ACCT_NO = process.env.NEXT_PUBLIC_BANK_ACCT_NO ?? '01185-0-01-302145-8'

const STATUS_CONFIG = {
  PENDING:  { label: 'Pending Payment', cls: 'bg-amber-50 text-amber-700 border-amber-200',  Icon: Clock        },
  PAID:     { label: 'Paid',            cls: 'bg-green-50 text-green-700 border-green-200',  Icon: CheckCircle2 },
  FAILED:   { label: 'Not Approved',    cls: 'bg-red-50   text-red-700   border-red-200',    Icon: XCircle      },
  REFUNDED: { label: 'Refunded',        cls: 'bg-gray-100 text-gray-600  border-gray-200',   Icon: XCircle      },
} as const

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-MY', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

function fmtAmount(n: number, currency: string) {
  const sym = currency === 'SGD' ? 'S$' : 'RM'
  return `${sym} ${n.toFixed(2)}`
}

// ── Skeleton ─────────────────────────────────────────────
function InvoiceSkeleton() {
  return (
    <div className="w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl animate-modal-enter">
      {/* Header skeleton */}
      <div className="px-8 pt-8 pb-6 border-b border-gray-100 flex items-start justify-between">
        <div className="space-y-2">
          <div className="skeleton h-8 w-28" />
          <div className="skeleton h-3 w-20" />
        </div>
        <div className="text-right space-y-1.5">
          <div className="skeleton h-3 w-14 ml-auto" />
          <div className="skeleton h-5 w-36 ml-auto" />
          <div className="skeleton h-3 w-24 ml-auto" />
        </div>
      </div>

      {/* Status badge skeleton */}
      <div className="px-8 py-5 border-b border-gray-100">
        <div className="skeleton h-7 w-36 rounded-full" />
      </div>

      {/* Body skeleton */}
      <div className="px-8 py-6 space-y-6">

        {/* Gradient bar placeholder */}
        <div className="skeleton h-[3px] w-full rounded-full" />

        {/* Bill to */}
        <div className="space-y-1.5">
          <div className="skeleton h-3 w-10" />
          <div className="skeleton h-4 w-48" />
          <div className="skeleton h-3 w-64" />
          <div className="skeleton h-3 w-40" />
        </div>

        {/* Line items table */}
        <div className="border border-gray-100 rounded-xl overflow-hidden">
          {/* Table header */}
          <div className="bg-gray-50 px-4 py-3 flex justify-between">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-3 w-14" />
          </div>
          {/* Row 1 */}
          <div className="px-4 py-4 flex justify-between border-t border-gray-50">
            <div className="skeleton h-4 w-56" />
            <div className="skeleton h-4 w-20" />
          </div>
          {/* Total row */}
          <div className="bg-gray-50 px-4 py-3 flex justify-between border-t border-gray-100">
            <div className="skeleton h-4 w-10" />
            <div className="skeleton h-5 w-24" />
          </div>
        </div>

        {/* Payment details box */}
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-2.5">
          <div className="skeleton h-3 w-32 bg-blue-200" />
          {[80, 64, 96].map(w => (
            <div key={w} className="flex justify-between">
              <div className="skeleton h-3 w-16 bg-blue-200" />
              <div className={`skeleton h-3 bg-blue-200`} style={{ width: w }} />
            </div>
          ))}
        </div>
      </div>

      {/* Footer skeleton */}
      <div className="px-8 py-5 border-t border-gray-100 flex justify-center">
        <div className="skeleton h-3 w-64" />
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────
export default function InvoiceClient({ invoice, merchant }: InvoiceProps) {
  // Simulate brief loading for skeleton demo (remove if data arrives instantly)
  const [loaded,  setLoaded]  = useState(false)
  const [exiting, setExiting] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  // Mark as loaded after mount (next tick) — shows skeleton flash on slow connections
  useEffect(() => {
    const id = requestAnimationFrame(() => setLoaded(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Lock body scroll while overlay is open
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const handleBack = () => {
    setExiting(true)
    // Wait for exit animation before navigating
    setTimeout(() => window.history.back(), 200)
  }

  const handlePrint = () => window.print()

  const statusCfg = STATUS_CONFIG[invoice.paymentStatus as keyof typeof STATUS_CONFIG]
    ?? { label: invoice.paymentStatus, cls: 'bg-gray-100 text-gray-600 border-gray-200', Icon: Clock }

  const typeLabel = invoice.type === 'SUBSCRIPTION'
    ? 'Annual Subscription (Standard Plan)'
    : 'Promotion Credits Top-Up'

  return (
    <>
      {/* Print CSS */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
          #invoice-print-area { position: fixed; top: 0; left: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* ── Fullscreen backdrop ─────────────────────────── */}
      <div
        className={`fixed inset-0 z-[200] flex flex-col no-print ${
          exiting ? 'animate-fade-out' : 'animate-backdrop-enter'
        }`}
        style={{ backgroundColor: 'rgba(0,0,0,0.82)' }}
      >
        {/* Action bar */}
        <div className="flex items-center justify-between px-5 py-4 flex-shrink-0">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-sm text-white/60 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          {loaded && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-medium rounded-xl transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print / Save PDF
            </button>
          )}
        </div>

        {/* ── Scrollable content area ── */}
        <div className="flex-1 overflow-y-auto px-4 pb-10">
          <div className="flex justify-center">

            {/* Skeleton while loading */}
            {!loaded && <InvoiceSkeleton />}

            {/* Invoice card — animate in once loaded, animate out on exit */}
            {loaded && (
              <div
                id="invoice-print-area"
                ref={printRef}
                className={`w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl ${
                  exiting ? 'animate-modal-exit' : 'animate-modal-enter'
                }`}
              >
                {/* ── Header ── */}
                <div className="px-8 pt-8 pb-6 border-b border-gray-100 flex items-start justify-between">
                  <div>
                    <div className="text-2xl font-bold mb-1">
                      <span style={{ color: '#26C18E' }}>j</span>
                      <span style={{ color: '#F5A623' }}>i</span>
                      <span style={{ color: '#3B7FE8' }}>o</span>
                      <span className="text-gray-800">.zone</span>
                    </div>
                    <p className="text-xs text-gray-400">jio.zone Merchant Platform</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Invoice</p>
                    <p className="text-lg font-mono font-semibold text-gray-900">{invoice.invoiceNo}</p>
                    <p className="text-xs text-gray-400 mt-1">{fmtDate(invoice.createdAt)}</p>
                  </div>
                </div>

                {/* ── Status badge ── */}
                <div className="px-8 py-5 border-b border-gray-100">
                  <span className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border font-medium ${statusCfg.cls}`}>
                    <statusCfg.Icon className="w-3.5 h-3.5" />
                    {statusCfg.label}
                  </span>
                  {invoice.paymentStatus === 'PAID' && invoice.approvedAt && (
                    <span className="text-xs text-gray-400 ml-2">
                      Approved on {fmtDate(invoice.approvedAt)}
                    </span>
                  )}
                </div>

                {/* ── Body ── */}
                <div className="px-8 py-6">

                  {/* Gradient divider */}
                  <div
                    className="h-[3px] rounded-full mb-6"
                    style={{
                      background:
                        'linear-gradient(to right, #26C18E 0%, #26C18E 28%, #F5A623 38%, #F5A623 50%, #3B7FE8 62%, #3B7FE8 100%)',
                    }}
                  />

                  {/* Bill to */}
                  <div className="mb-6">
                    <p className="text-[10px] uppercase tracking-wider text-gray-400 mb-1">Bill to</p>
                    <p className="text-sm font-semibold text-gray-900">{merchant.storeName}</p>
                    <p className="text-xs text-gray-500">{merchant.address}</p>
                    <p className="text-xs text-gray-500">
                      {merchant.city}{merchant.state ? `, ${merchant.state}` : ''}, {merchant.country}
                    </p>
                    <p className="text-xs text-gray-500">{merchant.contactNumber}</p>
                  </div>

                  {/* Line items */}
                  <div className="border border-gray-100 rounded-xl overflow-hidden mb-6">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="text-left text-xs font-medium text-gray-500 px-4 py-3">Description</th>
                          <th className="text-right text-xs font-medium text-gray-500 px-4 py-3">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-gray-50">
                          <td className="px-4 py-3 text-gray-800">{typeLabel}</td>
                          <td className="px-4 py-3 text-right font-medium text-gray-900">
                            {fmtAmount(invoice.subtotal, invoice.currency)}
                          </td>
                        </tr>
                        {invoice.transactionFee > 0 && (
                          <tr className="border-b border-gray-50">
                            <td className="px-4 py-3 text-gray-500 text-xs">Transaction fee</td>
                            <td className="px-4 py-3 text-right text-gray-500 text-xs">
                              {fmtAmount(invoice.transactionFee, invoice.currency)}
                            </td>
                          </tr>
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="bg-gray-50">
                          <td className="px-4 py-3 font-semibold text-gray-900">Total</td>
                          <td className="px-4 py-3 text-right font-bold text-gray-900 text-base">
                            {fmtAmount(invoice.total, invoice.currency)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Payment instructions — PENDING offline */}
                  {invoice.paymentStatus === 'PENDING' && invoice.paymentMethod === 'OFFLINE' && (
                    <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl mb-6">
                      <p className="text-xs font-semibold text-blue-800 mb-3 uppercase tracking-wide">
                        Bank Transfer Details
                      </p>
                      <div className="space-y-2">
                        {[
                          { label: 'Bank',         value: BANK_NAME,    mono: false },
                          { label: 'Account name', value: BANK_ACCOUNT, mono: false },
                          { label: 'Account no.',  value: BANK_ACCT_NO, mono: true  },
                        ].map(row => (
                          <div key={row.label} className="flex justify-between items-center">
                            <span className="text-xs text-blue-500">{row.label}</span>
                            <span className={`text-sm font-medium text-blue-900 ${row.mono ? 'font-mono' : ''}`}>
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                      {invoice.bankRef && (
                        <div className="mt-3 pt-3 border-t border-blue-200">
                          <div className="flex justify-between items-center">
                            <span className="text-xs text-blue-500">Your reference</span>
                            <span className="text-sm font-mono font-medium text-blue-900">{invoice.bankRef}</span>
                          </div>
                        </div>
                      )}
                      <p className="text-[11px] text-blue-600 mt-3 pt-3 border-t border-blue-200">
                        💡 Please use the Invoice No. as your bank transfer reference.
                      </p>
                    </div>
                  )}

                  {/* Paid reference */}
                  {invoice.paymentStatus === 'PAID' && invoice.bankRef && (
                    <div className="p-4 bg-green-50 border border-green-100 rounded-xl mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-green-600">Bank reference</span>
                        <span className="text-sm font-mono font-medium text-green-800">{invoice.bankRef}</span>
                      </div>
                    </div>
                  )}

                  {/* Rejected reason */}
                  {invoice.paymentStatus === 'FAILED' && invoice.rejectedReason && (
                    <div className="p-4 bg-red-50 border border-red-100 rounded-xl mb-6">
                      <p className="text-xs font-semibold text-red-700 mb-1">Rejection reason</p>
                      <p className="text-sm text-red-600">{invoice.rejectedReason}</p>
                    </div>
                  )}

                  {/* Receipt link */}
                  {invoice.receiptUrl && (
                    <div className="mb-6">
                      <a
                        href={invoice.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-jio-blue hover:underline"
                      >
                        View uploaded receipt →
                      </a>
                    </div>
                  )}
                </div>

                {/* ── Footer ── */}
                <div className="px-8 py-5 border-t border-gray-100 text-center">
                  <p className="text-xs text-gray-400">
                    Questions? WhatsApp us or email support@jio.zone
                  </p>
                  <p className="text-[10px] text-gray-300 mt-1">
                    jio.zone · Mount Austin & Austin Crest, Johor Bahru
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
