'use client'
// src/app/merchant/dashboard/credit/CreditClient.tsx

import { useState, useRef, useEffect } from 'react'
import {
  Wallet, Upload, Clock, CheckCircle2,
  XCircle, FileText, RefreshCw, X, Info, Printer,
} from 'lucide-react'
import { useLang }     from '@/lib/i18n/useLang'
import { formatPrice } from '@/lib/countryConfig'
import ImageLightbox   from '@/components/ui/ImageLightbox'

// ─── Env constants ────────────────────────────────────────
const BANK_NAME    = process.env.NEXT_PUBLIC_BANK_NAME    ?? 'Alliance Bank'
const BANK_ACCOUNT = process.env.NEXT_PUBLIC_BANK_ACCOUNT ?? 'Face One Enterprise'
const BANK_ACCT_NO = process.env.NEXT_PUBLIC_BANK_ACCT_NO ?? '01185-0-01-302145-8'
const COMPANY_NAME    = process.env.NEXT_PUBLIC_COMPANY_NAME    ?? 'Face One Enterprise'
const COMPANY_REG     = process.env.NEXT_PUBLIC_COMPANY_REG     ?? ''
const COMPANY_ADDRESS = process.env.NEXT_PUBLIC_COMPANY_ADDRESS ?? ''

// ─── Types ────────────────────────────────────────────────
interface Topup {
  id:             string
  amount:         number
  creditAdded:    number
  status:         string
  gateway:        string
  receiptUrl:     string | null
  bankRef:        string | null
  rejectedReason: string | null
  createdAt:      string
  approvedAt:     string | null
  invoiceNo:      string | null
  invoiceId:      string | null
  paymentStatus:  string | null
}

interface MerchantInfo {
  storeName:     string
  email:         string
  contactNumber: string
  address:       string
  city:          string
  state:         string
}

interface Props {
  merchantId:     string
  creditBalance:  number
  lowCreditAlert: number
  currency:       'MYR' | 'SGD'
  merchantInfo:   MerchantInfo
  topups:         Topup[]
}

// ─── Invoice Modal ────────────────────────────────────────
// Animated: backdrop fade + card scale+slide-up on enter,
//           reversed on exit before calling onClose.
function InvoiceModal({
  topup, merchantInfo, currency, onClose,
}: {
  topup:        Topup
  merchantInfo: MerchantInfo
  currency:     'MYR' | 'SGD'
  onClose:      () => void
}) {
  const [exiting, setExiting] = useState(false)
  const sym        = currency === 'SGD' ? 'S$' : 'MYR'
  const isPaid     = topup.paymentStatus === 'PAID' || topup.status === 'APPROVED'
  const isPending  = topup.status === 'PENDING'
  const isRejected = topup.status === 'REJECTED'

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' })

  const handleClose = () => {
    setExiting(true)
    setTimeout(onClose, 220)
  }

  // Lock scroll
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-modal-content, #invoice-modal-content * { visibility: visible !important; }
          #invoice-modal-content { position: fixed; top: 0; left: 0; width: 100%; padding: 32px; background: white; }
          .invoice-no-print { display: none !important; }
        }
      `}</style>

      {/* Backdrop — fade in/out */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4
                   transition-opacity duration-200 ease-in-out"
        style={{
          backgroundColor: exiting ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.5)',
          // start transparent then browser paints first frame, so we need the animation approach:
        }}
        onClick={handleClose}
      >
        {/* Card — scale + translateY */}
        <div
          className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl
                     transition-all duration-220 ease-out"
          style={{
            transform: exiting ? 'scale(0.96) translateY(10px)' : 'scale(1) translateY(0)',
            opacity:   exiting ? 0 : 1,
          }}
          onClick={e => e.stopPropagation()}
        >
          {/* Close + Print */}
          <div className="invoice-no-print sticky top-0 z-10 flex items-center justify-between px-5 py-3 bg-white border-b border-gray-100 rounded-t-2xl">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              onClick={handleClose}
              className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div id="invoice-modal-content" className="p-8">
            {/* Header */}
            <div className="flex items-start justify-between mb-6">
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/jio.png" alt="jio.zone" className="h-10 w-auto mb-1" />
                <p className="text-[10px] uppercase tracking-widest text-gray-400 font-medium ml-0.5">Invoice</p>
              </div>
              {isPaid && <span className="text-xs font-bold px-3 py-1.5 border-2 border-green-500 text-green-600 rounded tracking-widest uppercase">Paid</span>}
              {isPending && <span className="text-xs font-bold px-3 py-1.5 border-2 border-amber-400 text-amber-600 rounded tracking-widest uppercase">Pending</span>}
              {isRejected && <span className="text-xs font-bold px-3 py-1.5 border-2 border-red-400 text-red-500 rounded tracking-widest uppercase">Rejected</span>}
            </div>

            <div className="h-px bg-gray-200 mb-6" />

            {/* Meta grid */}
            <div className="grid grid-cols-2 gap-6 mb-8 text-sm">
              <div className="space-y-2">
                <div>
                  <p className="text-[10px] text-gray-400">Invoice No.</p>
                  <p className="font-mono font-semibold text-gray-900 text-[13px]">{topup.invoiceNo ?? '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Date</p>
                  <p className="text-gray-800">{fmtDate(topup.createdAt)}</p>
                </div>
                {isPaid && topup.approvedAt && (
                  <div>
                    <p className="text-[10px] text-gray-400">Paid on</p>
                    <p className="text-gray-800">{fmtDate(topup.approvedAt)}</p>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div>
                  <p className="text-[10px] text-gray-400">Merchant</p>
                  <p className="font-semibold text-gray-900">{merchantInfo.storeName}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Email</p>
                  <p className="text-gray-700 text-[12px]">{merchantInfo.email}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Contact</p>
                  <p className="text-gray-700">{merchantInfo.contactNumber}</p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Address</p>
                  <p className="text-gray-700 text-[12px] leading-relaxed">{merchantInfo.address}</p>
                </div>
              </div>
            </div>

            {/* Line items */}
            <div className="border-t-2 border-b border-gray-900 mb-0">
              <div className="flex justify-between py-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Description</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Amount</span>
              </div>
            </div>
            <div className="border-b border-gray-200 flex justify-between py-3">
              <span className="text-sm text-gray-800">Promotion Credits Top-up</span>
              <span className="text-sm text-gray-900 font-medium">{sym} {topup.amount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-4 pb-6 border-b border-gray-200">
              <span className="text-sm font-bold text-gray-900 uppercase tracking-wide">Total</span>
              <span className="text-xl font-bold text-gray-900">{sym} {topup.amount.toFixed(2)}</span>
            </div>

            {/* Payment method */}
            <div className="mt-5 p-4 bg-gray-50 rounded-xl border border-gray-100">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 mb-3">
                Payment Method: Bank Transfer
              </p>
              <div className="space-y-1.5 text-sm">
                {[
                  { label: 'Bank',           value: BANK_NAME,    mono: false },
                  { label: 'Account Name',   value: BANK_ACCOUNT, mono: false },
                  { label: 'Account No.',    value: BANK_ACCT_NO, mono: true  },
                  ...(topup.bankRef ? [{ label: 'Your Reference', value: topup.bankRef, mono: true }] : []),
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center">
                    <span className="text-gray-400 text-xs">{row.label}</span>
                    <span className={`text-gray-800 font-medium text-[13px] ${row.mono ? 'font-mono' : ''}`}>{row.value}</span>
                  </div>
                ))}
              </div>
            </div>

            {isRejected && topup.rejectedReason && (
              <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-xl">
                <p className="text-xs font-semibold text-red-600 mb-0.5">Rejection reason</p>
                <p className="text-sm text-red-500">{topup.rejectedReason}</p>
              </div>
            )}

            <div className="mt-8 pt-5 border-t border-gray-100 text-center">
              <p className="text-[10px] text-gray-400 leading-relaxed">
                {process.env.NEXT_PUBLIC_PLATFORM_NAME ?? 'jio.zone'} · {COMPANY_NAME}
                {COMPANY_REG ? ` · (${COMPANY_REG})` : ''}
                {COMPANY_ADDRESS ? ` · ${COMPANY_ADDRESS}` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// ─── Animated form wrapper ────────────────────────────────
// Slide down on enter, slide up on exit.
// Uses max-height + opacity transition — works without JS timers.
function AnimatedForm({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div
      className="overflow-hidden transition-all duration-300 ease-in-out"
      style={{
        maxHeight: show ? '900px' : '0px',
        opacity:   show ? 1 : 0,
        // Small translateY for extra polish
        transform: show ? 'translateY(0)' : 'translateY(-8px)',
        marginBottom: show ? undefined : 0,
      }}
    >
      {children}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────
export default function CreditClient({
  merchantId, creditBalance, lowCreditAlert, currency, merchantInfo, topups: initialTopups,
}: Props) {
  const { t } = useLang()

  const [topups,       setTopups]       = useState<Topup[]>(initialTopups)
  const [showForm,     setShowForm]     = useState(false)
  const [amount,       setAmount]       = useState('')
  const [bankRef,      setBankRef]      = useState('')
  const [receiptFile,  setReceiptFile]  = useState<File | null>(null)
  const [receiptUrl,   setReceiptUrl]   = useState<string | null>(null)
  const [uploading,    setUploading]    = useState(false)
  const [submitting,   setSubmitting]   = useState(false)
  const [error,        setError]        = useState<string | null>(null)
  const [success,      setSuccess]      = useState<string | null>(null)
  const [balance,      setBalance]      = useState(creditBalance)
  const [lightboxUrl,  setLightboxUrl]  = useState<string | null>(null)
  const [invoiceTopup, setInvoiceTopup] = useState<Topup | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const isLowCredit  = balance < lowCreditAlert
  const parsedAmount = parseFloat(amount || '0')

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setReceiptFile(file)
    setError(null)
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('type', 'receipt')
      const res  = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? t.creditUploadFailed)
      setReceiptUrl(data.url)
    } catch (e: any) {
      setError(e.message)
      setReceiptFile(null)
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async () => {
    setError(null)
    if (!parsedAmount || parsedAmount < 10) { setError(t.creditMinAmount); return }
    setSubmitting(true)
    try {
      const res  = await fetch('/api/merchants/topup', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parsedAmount, bankRef: bankRef || undefined, receiptUrl: receiptUrl || undefined }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? t.creditSubmitFailed)

      const listRes  = await fetch('/api/merchants/topup')
      const listData = await listRes.json()
      if (listRes.ok) setTopups(listData.topups)

      setSuccess(t.creditRequestSubmitted(data.invoiceNo))
      setShowForm(false)
      setAmount(''); setBankRef(''); setReceiptFile(null); setReceiptUrl(null)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  const StatusBadge = ({ status }: { status: string }) => {
    const cfg = {
      PENDING:  { label: t.creditPendingReview, cls: 'bg-amber-50 text-amber-700 border-amber-200', Icon: Clock        },
      APPROVED: { label: t.creditApproved,      cls: 'bg-green-50 text-green-700 border-green-200', Icon: CheckCircle2 },
      REJECTED: { label: t.creditRejected,      cls: 'bg-red-50   text-red-700   border-red-200',   Icon: XCircle      },
    }[status] ?? { label: status, cls: 'bg-gray-100 text-gray-500 border-gray-200', Icon: Clock }
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border font-medium ${cfg.cls}`}>
        <cfg.Icon className="w-3 h-3" />
        {cfg.label}
      </span>
    )
  }

  return (
    <div className="max-w-2xl">

      {lightboxUrl && <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />}
      {invoiceTopup && (
        <InvoiceModal
          topup={invoiceTopup}
          merchantInfo={merchantInfo}
          currency={currency}
          onClose={() => setInvoiceTopup(null)}
        />
      )}

      <h1 className="text-lg font-semibold text-gray-900 mb-1">{t.creditAndPayout}</h1>
      <p className="text-sm text-gray-400 mb-6">{t.creditBalanceDesc}</p>

      {/* Success */}
      {success && (
        <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-xl mb-5">
          <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-green-700 flex-1">{success}</p>
          <button onClick={() => setSuccess(null)}><X className="w-4 h-4 text-green-400 hover:text-green-600" /></button>
        </div>
      )}

      {/* Balance card */}
      <div className="card p-6 mb-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">{t.creditAndPayout}</p>
            <p className={`text-3xl font-bold ${isLowCredit ? 'text-amber-600' : 'text-gray-900'}`}>
              {formatPrice(balance, currency)}
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center">
            <Wallet className="w-7 h-7 text-jio-blue" />
          </div>
        </div>

        <div className="flex items-start gap-2 p-3 bg-gray-50 rounded-lg mb-5">
          <Info className="w-3.5 h-3.5 text-gray-400 flex-shrink-0 mt-0.5" />
          <div className="text-[11px] text-gray-500 leading-relaxed space-y-0.5">
            <p>{t.creditHowItWorks}:</p>
            <p>• {t.creditReferralRewardNote}</p>
            <p>• {t.creditServiceFeeNote}</p>
          </div>
        </div>

        {/* Add Credits button — hides when form is open */}
        <div
          className="overflow-hidden transition-all duration-300 ease-in-out"
          style={{ maxHeight: showForm ? '0px' : '60px', opacity: showForm ? 0 : 1 }}
        >
          <button
            onClick={() => { setShowForm(true); setError(null); setSuccess(null) }}
            className="w-full py-2.5 bg-jio-blue text-white text-sm font-medium rounded-xl hover:bg-blue-600 transition-colors"
          >
            + {t.creditAddCredits}
          </button>
        </div>
      </div>

      {/* ── Add credits form — animated slide-down ── */}
      <AnimatedForm show={showForm}>
        <div className="card p-6 mb-5 border-2 border-blue-100">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-gray-900">{t.creditAddCreditsTitle}</h2>
            <button
              onClick={() => { setShowForm(false); setError(null) }}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Bank details */}
          <div className="bg-gray-50 rounded-xl p-4 mb-5">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">
              {t.creditBankTransferDetails}
            </p>
            <div className="space-y-2 text-sm">
              {[
                { label: t.creditBankName,    value: BANK_NAME,    mono: false },
                { label: t.creditAccountName, value: BANK_ACCOUNT, mono: false },
                { label: t.creditAccountNo,   value: BANK_ACCT_NO, mono: true  },
              ].map(row => (
                <div key={row.label} className="flex justify-between items-center">
                  <span className="text-gray-400 text-xs">{row.label}</span>
                  <span className={`font-medium text-gray-800 ${row.mono ? 'font-mono' : ''}`}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Amount */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-600 mb-1.5">
              {t.creditTopupAmount} <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">RM</span>
              <input
                type="number" min="10" step="1" value={amount}
                onChange={e => setAmount(e.target.value)} placeholder="0.00"
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-jio-blue"
              />
            </div>
            {parsedAmount >= 10 && (
              <p className="text-xs text-green-600 mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <strong>RM {parsedAmount.toFixed(2)}</strong> {t.creditWillBeAdded}
              </p>
            )}
          </div>

          {/* Bank reference */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-600 mb-1.5">
              {t.creditBankTransferRef}
              <span className="text-gray-400 font-normal ml-1">{t.creditBankTransferRefHint}</span>
            </label>
            <input
              type="text" value={bankRef} onChange={e => setBankRef(e.target.value)}
              placeholder="e.g. TT2026050900123"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-jio-blue"
            />
          </div>

          {/* Receipt */}
          <div className="mb-5">
            <label className="block text-xs font-medium text-gray-600 mb-1">{t.creditUploadReceipt}</label>
            <p className="text-[11px] text-gray-400 mb-2">{t.creditUploadHint}</p>
            <input
              ref={fileRef} type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,application/pdf"
              onChange={handleFileChange} className="hidden"
            />
            {receiptFile ? (
              <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                <span className="text-xs text-green-700 flex-1 truncate">{receiptFile.name}</span>
                <button onClick={() => { setReceiptFile(null); setReceiptUrl(null); if (fileRef.current) fileRef.current.value = '' }} className="text-green-400 hover:text-green-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()} disabled={uploading}
                className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-blue-200 hover:text-jio-blue transition-colors disabled:opacity-50"
              >
                {uploading
                  ? <><RefreshCw className="w-4 h-4 animate-spin" /> {t.creditUploading}</>
                  : <><Upload className="w-4 h-4" /> {t.creditClickToUpload}</>
                }
              </button>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-600 mb-4 flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" /> {error}
            </p>
          )}

          <button
            onClick={handleSubmit}
            disabled={submitting || uploading || !amount || parsedAmount < 10}
            className="w-full py-2.5 bg-jio-blue text-white text-sm font-medium rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? t.creditSubmitting : t.creditSubmitRequest}
          </button>

          <p className="text-[11px] text-gray-400 text-center mt-3">{t.creditReviewNote}</p>
        </div>
      </AnimatedForm>

      {/* History */}
      <div>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">{t.creditHistory}</h2>

        {topups.length === 0 ? (
          <div className="card p-8 text-center text-gray-400">
            <Wallet className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">{t.creditNoCreditHistory}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {topups.map(topup => (
              <div key={topup.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      {topup.invoiceNo && (
                        <span className="text-[11px] font-mono text-gray-400">{topup.invoiceNo}</span>
                      )}
                      <StatusBadge status={topup.status} />
                    </div>
                    <p className="text-sm font-semibold text-gray-900">
                      {formatPrice(topup.amount, currency)}
                      <span className="text-xs text-gray-400 font-normal ml-1.5">
                        → {formatPrice(topup.creditAdded, currency)} {t.creditCredits}
                      </span>
                    </p>
                    {topup.bankRef && <p className="text-xs text-gray-400 mt-0.5">Ref: {topup.bankRef}</p>}
                    {topup.status === 'REJECTED' && topup.rejectedReason && (
                      <p className="text-xs text-red-500 mt-1">{topup.rejectedReason}</p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0 flex flex-col items-end gap-1.5">
                    <p className="text-xs text-gray-400">
                      {new Date(topup.createdAt).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                    {topup.invoiceNo && (
                      <button
                        onClick={() => setInvoiceTopup(topup)}
                        className="inline-flex items-center gap-1 text-[11px] text-jio-blue hover:underline"
                      >
                        <Printer className="w-3 h-3" />
                        {t.creditInvoice}
                      </button>
                    )}
                    {topup.receiptUrl && (
                      <button
                        onClick={() => setLightboxUrl(topup.receiptUrl!)}
                        className="inline-flex items-center gap-1 text-[11px] text-gray-400 hover:text-jio-blue"
                      >
                        <FileText className="w-3 h-3" />
                        {t.creditReceipt}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
