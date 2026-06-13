'use client'
// src/app/merchant/dashboard/reports/ReportsClient.tsx
import { useState } from 'react'
import {
  CreditCard, Users, Building2, TrendingUp,
  ShoppingBag, Tag, CheckCircle2, BarChart3,
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

// ── Types ──────────────────────────────────────────────────

interface ScenarioRow {
  scenario:    string
  count:       number
  salesAmt:    number
  discountAmt: number
  finalAmt:    number
}

interface ScanTypeRow {
  type:        string
  count:       number
  salesAmt:    number
  discountAmt: number
}

interface TxRow {
  id:           string
  confirmedAt:  string
  customerName: string | null
  originalAmt:  number
  discountPct:  number
  discountAmt:  number
  finalAmt:     number
  scanType:     string
  scenario:     string | null
  referral:     number
  fee:          number
}

interface Props {
  creditBalance:  number
  totalTopups:    number
  totalSpent:     number
  paidToSharers:  number
  paidToPlatform: number
  totalSales:     number
  totalDiscount:  number
  totalFinal:     number
  txCount:        number
  byScenario:     ScenarioRow[]
  byScanType:     ScanTypeRow[]
  transactions:   TxRow[]
}

// ── Helpers ────────────────────────────────────────────────

const fmt = (n: number) => `RM ${n.toFixed(2)}`

const SCENARIO_LABEL: Record<string, string> = {
  PEAK:   '⚡ Peak',
  NORMAL: '☀ Normal',
  QUIET:  '🌙 Quiet',
  NONE:   '— No discount',
}

const SCENARIO_COLOR: Record<string, string> = {
  PEAK:   'text-red-600',
  NORMAL: 'text-blue-600',
  QUIET:  'text-cyan-600',
  NONE:   'text-gray-400',
}

type Tab = 'summary' | 'credits' | 'transactions'

// ── Component ──────────────────────────────────────────────

export default function ReportsClient({
  creditBalance, totalTopups, totalSpent, paidToSharers, paidToPlatform,
  totalSales, totalDiscount, totalFinal, txCount,
  byScenario, byScanType, transactions,
}: Props) {
  const { t, lang } = useLang()
  const [tab, setTab] = useState<Tab>('summary')

  const locale = lang === 'zh' ? 'zh-MY' : lang === 'ms' ? 'ms-MY' : 'en-MY'
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      timeZone: 'Asia/Kuala_Lumpur',
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    })

  const TABS: { key: Tab; label: string }[] = [
    { key: 'summary',      label: t.reportsSummary },
    { key: 'credits',      label: t.reportsCredits },
    { key: 'transactions', label: `${t.reportsTransactions} (${txCount})` },
  ]

  return (
    <div className="space-y-5">

      <div>
        <h1 className="text-lg font-semibold text-gray-900">{t.reports}</h1>
        <p className="text-sm text-gray-500">{t.reportsSub}</p>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map(tb => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              tab === tb.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════
          TAB: SUMMARY
      ══════════════════════════════════════════════════════ */}
      {tab === 'summary' && (
        <div className="space-y-5">

          {/* ── Sales overview ── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: ShoppingBag, label: t.reportsTotalSales,    value: fmt(totalSales),    color: 'text-gray-900' },
              { icon: Tag,         label: t.reportsDiscountGiven,  value: fmt(totalDiscount), color: 'text-emerald-600' },
              { icon: TrendingUp,  label: t.reportsNetSales,       value: fmt(totalFinal),    color: 'text-blue-600' },
              { icon: BarChart3,   label: t.reportsTxCount,        value: txCount.toString(), color: 'text-gray-900' },
            ].map(card => (
              <div key={card.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <card.icon className="w-4 h-4 text-gray-400 mb-2" />
                <p className="text-xs text-gray-500 mb-1">{card.label}</p>
                <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
              </div>
            ))}
          </div>

          {/* ── By scenario ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-900">{t.reportsByScenario}</p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-400 font-semibold">
                  <th className="text-left px-4 py-2">{t.reportsScenario}</th>
                  <th className="text-right px-4 py-2">{t.reportsTxCount}</th>
                  <th className="text-right px-4 py-2">{t.reportsSalesAmt}</th>
                  <th className="text-right px-4 py-2">{t.reportsDiscount}</th>
                  <th className="text-right px-4 py-2">{t.reportsNet}</th>
                </tr>
              </thead>
              <tbody>
                {byScenario.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-gray-400 text-sm">{t.reportsNoData}</td></tr>
                ) : byScenario.map(r => (
                  <tr key={r.scenario} className="border-b border-gray-50">
                    <td className={`px-4 py-2.5 font-semibold text-sm ${SCENARIO_COLOR[r.scenario] ?? 'text-gray-500'}`}>
                      {SCENARIO_LABEL[r.scenario] ?? r.scenario}
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{r.count}</td>
                    <td className="px-4 py-2.5 text-right text-gray-900">{fmt(r.salesAmt)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-600">−{fmt(r.discountAmt)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-blue-600">{fmt(r.finalAmt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── By scan type ── */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-900">{t.reportsByScanType}</p>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs text-gray-400 font-semibold">
                  <th className="text-left px-4 py-2">{t.reportsType}</th>
                  <th className="text-right px-4 py-2">{t.reportsTxCount}</th>
                  <th className="text-right px-4 py-2">{t.reportsSalesAmt}</th>
                  <th className="text-right px-4 py-2">{t.reportsDiscount}</th>
                </tr>
              </thead>
              <tbody>
                {byScanType.map(r => (
                  <tr key={r.type} className="border-b border-gray-50">
                    <td className="px-4 py-2.5 flex items-center gap-1.5">
                      {r.type === 'COUPON'
                        ? <><Tag className="w-3.5 h-3.5 text-blue-500" /><span className="font-medium text-blue-700">{t.scanCouponType}</span></>
                        : <><CheckCircle2 className="w-3.5 h-3.5 text-gray-400" /><span className="text-gray-600">{t.scanCheckinType}</span></>
                      }
                    </td>
                    <td className="px-4 py-2.5 text-right text-gray-600">{r.count}</td>
                    <td className="px-4 py-2.5 text-right text-gray-900">{fmt(r.salesAmt)}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-600">−{fmt(r.discountAmt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          TAB: CREDITS
      ══════════════════════════════════════════════════════ */}
      {tab === 'credits' && (
        <div className="space-y-4">

          {/* Balance card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-1">
              <CreditCard className="w-4 h-4 text-blue-500" />
              <p className="text-sm font-semibold text-gray-700">{t.creditBalance}</p>
            </div>
            <p className="text-3xl font-bold text-gray-900">{fmt(creditBalance)}</p>
          </div>

          {/* Credit flow breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50',
                label: t.reportsCreditsAdded, value: fmt(totalTopups),
                sub: t.reportsCreditsAddedSub,
              },
              {
                icon: Users, color: 'text-blue-600', bg: 'bg-blue-50',
                label: t.reportsPaidSharers, value: fmt(paidToSharers),
                sub: t.reportsPaidSharersSub,
              },
              {
                icon: Building2, color: 'text-purple-600', bg: 'bg-purple-50',
                label: t.reportsPaidPlatform, value: fmt(paidToPlatform),
                sub: t.reportsPaidPlatformSub,
              },
            ].map(card => (
              <div key={card.label} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <div className={`w-8 h-8 rounded-xl ${card.bg} flex items-center justify-center mb-3`}>
                  <card.icon className={`w-4 h-4 ${card.color}`} />
                </div>
                <p className="text-xs text-gray-500 mb-0.5">{card.label}</p>
                <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
                <p className="text-[10px] text-gray-400 mt-1">{card.sub}</p>
              </div>
            ))}
          </div>

          {/* Spend breakdown bar */}
          {totalSpent > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <p className="text-sm font-semibold text-gray-700 mb-3">{t.reportsCreditBreakdown}</p>
              <div className="flex rounded-full overflow-hidden h-3 mb-2">
                <div
                  className="bg-blue-400 transition-all"
                  style={{ width: `${(paidToSharers / totalSpent) * 100}%` }}
                />
                <div
                  className="bg-purple-400 transition-all"
                  style={{ width: `${(paidToPlatform / totalSpent) * 100}%` }}
                />
              </div>
              <div className="flex gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-400 inline-block"/>{t.reportsPaidSharers} {fmt(paidToSharers)}</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-400 inline-block"/>{t.reportsPaidPlatform} {fmt(paidToPlatform)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          TAB: TRANSACTIONS
      ══════════════════════════════════════════════════════ */}
      {tab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-400">{t.reportsNoData}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-xs text-gray-400 font-semibold">
                    <th className="text-left px-4 py-3">{t.reportsDate}</th>
                    <th className="text-left px-4 py-3">{t.reportsCustomer}</th>
                    <th className="text-right px-4 py-3">{t.reportsSalesAmt}</th>
                    <th className="text-right px-4 py-3">{t.reportsDiscount}</th>
                    <th className="text-right px-4 py-3">{t.reportsNet}</th>
                    <th className="text-right px-4 py-3">{t.reportsReferral}</th>
                    <th className="text-right px-4 py-3">{t.reportsFee}</th>
                    <th className="text-center px-4 py-3">{t.reportsType}</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(tx => (
                    <tr key={tx.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-2.5 text-xs text-gray-400 whitespace-nowrap">{fmtDate(tx.confirmedAt)}</td>
                      <td className="px-4 py-2.5 text-gray-700 font-medium">{tx.customerName ?? t.scanCustomer}</td>
                      <td className="px-4 py-2.5 text-right text-gray-900">{fmt(tx.originalAmt)}</td>
                      <td className="px-4 py-2.5 text-right text-emerald-600">
                        {tx.discountAmt > 0 ? `−${fmt(tx.discountAmt)}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-blue-600">{fmt(tx.finalAmt)}</td>
                      <td className="px-4 py-2.5 text-right text-gray-400 text-xs">
                        {tx.referral > 0 ? fmt(tx.referral) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-400 text-xs">
                        {tx.fee > 0 ? fmt(tx.fee) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                          tx.scanType === 'COUPON'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-500'
                        }`}>
                          {tx.scanType === 'COUPON' ? t.scanCouponType : t.scanCheckinType}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
