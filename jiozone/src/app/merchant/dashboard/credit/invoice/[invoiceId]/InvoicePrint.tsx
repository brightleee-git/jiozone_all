'use client'
// src/app/merchant/dashboard/credit/invoice/[invoiceId]/InvoicePrint.tsx
//
// Renders as a fullscreen overlay that covers DashboardShell entirely.
// Feels like the receipt lightbox — consistent UX.
// Print: only the invoice card, everything else hidden.

import { useEffect }                                    from 'react'
import { Printer, ArrowLeft, CheckCircle2, Clock, XCircle } from 'lucide-react'

// ── Env constants ─────────────────────────────────────────
const BANK_NAME       = process.env.NEXT_PUBLIC_BANK_NAME       ?? 'Alliance Bank'
const BANK_ACCOUNT    = process.env.NEXT_PUBLIC_BANK_ACCOUNT    ?? 'Face One Enterprise'
const BANK_ACCT_NO    = process.env.NEXT_PUBLIC_BANK_ACCT_NO    ?? '01185-0-01-302145-8'
const COMPANY_NAME    = process.env.NEXT_PUBLIC_COMPANY_NAME    ?? 'Face One Enterprise'
const COMPANY_REG     = process.env.NEXT_PUBLIC_COMPANY_REG     ?? ''
const COMPANY_ADDRESS = process.env.NEXT_PUBLIC_COMPANY_ADDRESS ?? 'Johor Bahru, Malaysia'
const PLATFORM_NAME   = process.env.NEXT_PUBLIC_PLATFORM_NAME   ?? 'jio.zone'

interface InvoiceData {
  id:             string
  invoiceNo:      string
  type:           string
  subtotal:       number
  transactionFee: number
  total:          number
  currency:       string
  paymentMethod:  string
  paymentStatus:  string
  bankRef:        string | null
  paidAt:         string | null
  createdAt:      string
  rejectedReason: string | null
}

interface MerchantData {
  storeName:     string
  email:         string
  contactNumber: string
  address:       string
  city:          string
  country:       string
  currency:      'MYR' | 'SGD'
  preferredLang: string
}

interface Props {
  invoice:  InvoiceData
  merchant: MerchantData
}

// ── i18n ──────────────────────────────────────────────────
const labels: Record<string, Record<string, string>> = {
  en: {
    title:           'INVOICE',
    invoiceNo:       'Invoice No.',
    date:            'Date',
    paidOn:          'Paid on',
    merchant:        'Merchant',
    email:           'Email',
    contact:         'Contact',
    address:         'Address',
    description:     'Description',
    amount:          'Amount',
    promotionCredit: 'Promotion Credits Top-up',
    txFee:           'Transaction Fee',
    total:           'TOTAL',
    paymentMethod:   'Payment Method',
    bankTransfer:    'Bank Transfer',
    bankName:        'Bank',
    accountName:     'Account Name',
    accountNo:       'Account No.',
    reference:       'Your Reference',
    PENDING:         'PENDING PAYMENT',
    PAID:            'PAID',
    FAILED:          'NOT APPROVED',
    REFUNDED:        'REFUNDED',
    rejectedNote:    'Rejection Reason',
    note:            'Please use the Invoice No. as your bank transfer reference.',
    printBtn:        'Print',
    backBtn:         'Back',
  },
  zh: {
    title:           '发票',
    invoiceNo:       '发票号码',
    date:            '日期',
    paidOn:          '付款日期',
    merchant:        '商家',
    email:           '电子邮件',
    contact:         '联系电话',
    address:         '地址',
    description:     '描述',
    amount:          '金额',
    promotionCredit: '推广积分充值',
    txFee:           '手续费',
    total:           '总计',
    paymentMethod:   '付款方式',
    bankTransfer:    '银行转账',
    bankName:        '银行',
    accountName:     '账户名称',
    accountNo:       '账户号码',
    reference:       '转账参考号',
    PENDING:         '待付款',
    PAID:            '已付款',
    FAILED:          '未批准',
    REFUNDED:        '已退款',
    rejectedNote:    '拒绝原因',
    note:            '请以发票号码作为银行转账参考号。',
    printBtn:        '打印',
    backBtn:         '返回',
  },
  ms: {
    title:           'INVOIS',
    invoiceNo:       'No. Invois',
    date:            'Tarikh',
    paidOn:          'Dibayar pada',
    merchant:        'Peniaga',
    email:           'E-mel',
    contact:         'Hubungi',
    address:         'Alamat',
    description:     'Penerangan',
    amount:          'Jumlah',
    promotionCredit: 'Top-up Kredit Promosi',
    txFee:           'Yuran Transaksi',
    total:           'JUMLAH',
    paymentMethod:   'Kaedah Pembayaran',
    bankTransfer:    'Pindahan Bank',
    bankName:        'Bank',
    accountName:     'Nama Akaun',
    accountNo:       'No. Akaun',
    reference:       'Rujukan Anda',
    PENDING:         'MENUNGGU PEMBAYARAN',
    PAID:            'DIBAYAR',
    FAILED:          'TIDAK DILULUSKAN',
    REFUNDED:        'DIKEMBALIKAN',
    rejectedNote:    'Sebab Penolakan',
    note:            'Sila gunakan No. Invois sebagai rujukan pindahan bank anda.',
    printBtn:        'Cetak',
    backBtn:         'Kembali',
  },
}

const STATUS_CFG = {
  PENDING:  { color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  PAID:     { color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  FAILED:   { color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  REFUNDED: { color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb' },
}

export default function InvoicePrint({ invoice, merchant }: Props) {
  const lang = labels[merchant.preferredLang] ? merchant.preferredLang : 'en'
  const L    = labels[lang]
  const cfg  = STATUS_CFG[invoice.paymentStatus as keyof typeof STATUS_CFG] ?? STATUS_CFG.PENDING

  // Lock body scroll — same as ImageLightbox
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-MY', {
      day: 'numeric', month: 'long', year: 'numeric',
    })

  const fmt = (n: number) => `${invoice.currency} ${n.toFixed(2)}`

  const footerLine = [
    PLATFORM_NAME,
    COMPANY_NAME,
    COMPANY_REG && `(${COMPANY_REG})`,
    COMPANY_ADDRESS,
  ].filter(Boolean).join('  ·  ')

  return (
    <>
      {/* ── Print CSS ─────────────────────────────────────── */}
      <style>{`
        @media print {
          /* Hide everything except invoice-printable */
          body > * { display: none !important; }
          .invoice-printable { display: block !important; position: static !important; overflow: visible !important; }
          .invoice-printable .no-print { display: none !important; }
          .invoice-card { box-shadow: none !important; border: none !important; border-radius: 0 !important; }
        }
        @page { margin: 12mm 14mm; size: A4; }
      `}</style>

      {/* ── Fullscreen overlay — covers DashboardShell ────── */}
      <div
        className="invoice-printable fixed inset-0 z-[200] bg-black/85 flex flex-col overflow-y-auto"
        style={{ fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif" }}
      >
        {/* Action bar — hidden on print */}
        <div className="no-print flex items-center justify-between px-5 py-4 flex-shrink-0">
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 text-sm text-white/70 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {L.backBtn}
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 bg-white text-gray-900 text-sm font-medium rounded-xl hover:bg-gray-100 transition-colors"
          >
            <Printer className="w-4 h-4" />
            {L.printBtn}
          </button>
        </div>

        {/* Invoice card — centred, scrollable */}
        <div className="flex-1 flex items-start justify-center px-4 pb-10">
          <div
            className="invoice-card w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* Header — logo + status */}
            <div style={{ padding: '28px 40px 24px', borderBottom: '1px solid #e5e7eb', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
              <div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/jio.png"
                  alt={PLATFORM_NAME}
                  style={{ height: 36, width: 'auto', display: 'block', marginBottom: 6 }}
                />
                <div style={{ fontSize: 11, color: '#9ca3af', letterSpacing: 1, textTransform: 'uppercase' }}>
                  {L.title}
                </div>
              </div>

              <div style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 8, padding: '6px 16px' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: cfg.color, letterSpacing: 0.5 }}>
                  {L[invoice.paymentStatus] ?? invoice.paymentStatus}
                </span>
              </div>
            </div>

            {/* Body */}
            <div style={{ padding: '32px 40px' }}>

              {/* Meta grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 40px', marginBottom: 32 }}>
                <div>
                  <Row label={L.invoiceNo} value={invoice.invoiceNo} mono />
                  <Row label={L.date}      value={formatDate(invoice.createdAt)} />
                  {invoice.paidAt && (
                    <Row label={L.paidOn}  value={formatDate(invoice.paidAt)} />
                  )}
                </div>
                <div>
                  <Row label={L.merchant} value={merchant.storeName} bold />
                  <Row label={L.email}    value={merchant.email} />
                  <Row label={L.contact}  value={merchant.contactNumber} />
                  <Row label={L.address}  value={`${merchant.address}, ${merchant.city}`} />
                </div>
              </div>

              {/* Line items */}
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 24 }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #111827' }}>
                    <th style={{ textAlign: 'left',  fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, paddingBottom: 8 }}>{L.description}</th>
                    <th style={{ textAlign: 'right', fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5, paddingBottom: 8 }}>{L.amount}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '12px 0', fontSize: 14, color: '#111827' }}>{L.promotionCredit}</td>
                    <td style={{ padding: '12px 0', fontSize: 14, color: '#111827', textAlign: 'right' }}>{fmt(invoice.subtotal)}</td>
                  </tr>
                  {invoice.transactionFee > 0 && (
                    <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '12px 0', fontSize: 14, color: '#111827' }}>{L.txFee}</td>
                      <td style={{ padding: '12px 0', fontSize: 14, color: '#111827', textAlign: 'right' }}>{fmt(invoice.transactionFee)}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: '2px solid #111827' }}>
                    <td style={{ padding: '14px 0 0', fontSize: 15, fontWeight: 700, color: '#111827' }}>{L.total}</td>
                    <td style={{ padding: '14px 0 0', fontSize: 20, fontWeight: 700, color: '#111827', textAlign: 'right' }}>{fmt(invoice.total)}</td>
                  </tr>
                </tfoot>
              </table>

              {/* Payment details */}
              <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '20px 24px', marginBottom: 12 }}>
                <p style={{ margin: '0 0 14px', fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {L.paymentMethod}: {L.bankTransfer}
                </p>
                <Row label={L.bankName}    value={BANK_NAME}    />
                <Row label={L.accountName} value={BANK_ACCOUNT} />
                <Row label={L.accountNo}   value={BANK_ACCT_NO} mono />
                {invoice.bankRef && (
                  <Row label={L.reference} value={invoice.bankRef} mono />
                )}
              </div>

              {/* PENDING note */}
              {invoice.paymentStatus === 'PENDING' && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '12px 20px', marginBottom: 12 }}>
                  <p style={{ margin: 0, fontSize: 12, color: '#92400e' }}>💡 {L.note}</p>
                </div>
              )}

              {/* REJECTED reason */}
              {invoice.paymentStatus === 'FAILED' && invoice.rejectedReason && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '16px 20px' }}>
                  <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#991b1b', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {L.rejectedNote}
                  </p>
                  <p style={{ margin: 0, fontSize: 13, color: '#7f1d1d' }}>{invoice.rejectedReason}</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: '16px 40px', borderTop: '1px solid #f3f4f6', textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 11, color: '#9ca3af', lineHeight: 1.6 }}>{footerLine}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

// ── Label-value row ────────────────────────────────────────
function Row({ label, value, mono = false, bold = false }: {
  label: string
  value: string
  mono?: boolean
  bold?: boolean
}) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 6, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 12, color: '#9ca3af', minWidth: 100, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 13, color: '#111827', fontFamily: mono ? 'monospace' : 'inherit', fontWeight: bold ? 600 : 400, wordBreak: 'break-word' }}>
        {value}
      </span>
    </div>
  )
}
