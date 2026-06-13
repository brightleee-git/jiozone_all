'use client'
// src/app/admin/dashboard/revenue/RevenueClient.tsx
import { useState } from 'react'
import { TrendingUp, Share2, Building2 } from 'lucide-react'

interface MerchantRow {
  merchantId:  string
  storeName:   string
  serviceFee:  number
  referralPaid: number
  txCount:     number
}

interface FeeRow {
  id:          string
  createdAt:   string
  merchantName: string
  amount:      number
  purchaseAmt: number
  discountPct: number
}

interface ReferralRow {
  id:          string
  createdAt:   string
  merchantName: string
  amount:      number
  description: string
}

interface Props {
  totalServiceFee:  number
  totalReferralOut: number
  byMerchant:       MerchantRow[]
  fees:             FeeRow[]
  referrals:        ReferralRow[]
}

type Tab = 'overview' | 'fees' | 'referrals'

const fmt = (n: number) => `RM ${n.toFixed(2)}`
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })

export default function RevenueClient({
  totalServiceFee, totalReferralOut, byMerchant, fees, referrals,
}: Props) {
  const [tab, setTab] = useState<Tab>('overview')

  const TABS: { key: Tab; label: string }[] = [
    { key: 'overview',  label: 'By Merchant' },
    { key: 'fees',      label: `Service Fees (${fees.length})` },
    { key: 'referrals', label: `Referrals Paid (${referrals.length})` },
  ]

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-xl font-bold text-white">Revenue</h1>
        <p className="text-sm text-gray-400">Platform service fees and referral rewards</p>
      </div>

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <p className="text-xs text-gray-400 font-medium">Platform Revenue</p>
          </div>
          <p className="text-2xl font-bold text-white">{fmt(totalServiceFee)}</p>
          <p className="text-xs text-gray-500 mt-1">5% service fee per redemption</p>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Share2 className="w-4 h-4 text-blue-400" />
            <p className="text-xs text-gray-400 font-medium">Referrals Paid</p>
          </div>
          <p className="text-2xl font-bold text-white">{fmt(totalReferralOut)}</p>
          <p className="text-xs text-gray-500 mt-1">10% to sharers per redemption</p>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-purple-400" />
            <p className="text-xs text-gray-400 font-medium">Merchants transacted</p>
          </div>
          <p className="text-2xl font-bold text-white">{byMerchant.length}</p>
          <p className="text-xs text-gray-500 mt-1">with at least 1 coupon redemption</p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-gray-900 p-1 rounded-xl border border-gray-800 w-fit">
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              tab === t.key
                ? 'bg-gray-700 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── By Merchant ── */}
      {tab === 'overview' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Merchant</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Redemptions</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Service Fee</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Referral Paid</th>
              </tr>
            </thead>
            <tbody>
              {byMerchant.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-10 text-gray-600 text-sm">No data yet</td>
                </tr>
              ) : byMerchant.map(m => (
                <tr key={m.merchantId} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 text-gray-200 font-medium">{m.storeName || m.merchantId.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-right text-gray-400">{m.txCount}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-400">{fmt(m.serviceFee)}</td>
                  <td className="px-4 py-3 text-right text-blue-400">{fmt(m.referralPaid)}</td>
                </tr>
              ))}
            </tbody>
            {byMerchant.length > 0 && (
              <tfoot>
                <tr className="border-t border-gray-700">
                  <td className="px-4 py-3 text-xs font-bold text-gray-300">Total</td>
                  <td className="px-4 py-3 text-right text-xs text-gray-400">
                    {byMerchant.reduce((s, m) => s + m.txCount, 0)}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-emerald-400">{fmt(totalServiceFee)}</td>
                  <td className="px-4 py-3 text-right text-sm font-bold text-blue-400">{fmt(totalReferralOut)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* ── Service Fees ── */}
      {tab === 'fees' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Date</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Merchant</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Purchase</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Disc %</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Fee (5%)</th>
              </tr>
            </thead>
            <tbody>
              {fees.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-10 text-gray-600">No records yet</td></tr>
              ) : fees.map(r => (
                <tr key={r.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                  <td className="px-4 py-3 text-gray-300">{r.merchantName}</td>
                  <td className="px-4 py-3 text-right text-gray-400">{fmt(r.purchaseAmt)}</td>
                  <td className="px-4 py-3 text-right text-gray-500">{r.discountPct}%</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-400">{fmt(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Referrals Paid ── */}
      {tab === 'referrals' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Date</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Merchant</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-400">Note</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-gray-400">Amount (10%)</th>
              </tr>
            </thead>
            <tbody>
              {referrals.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-10 text-gray-600">No records yet</td></tr>
              ) : referrals.map(r => (
                <tr key={r.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                  <td className="px-4 py-3 text-gray-300">{r.merchantName}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{r.description}</td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-400">{fmt(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </div>
  )
}
