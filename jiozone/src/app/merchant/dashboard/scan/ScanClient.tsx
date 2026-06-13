'use client'
// src/app/merchant/dashboard/scan/ScanClient.tsx
import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Bell, Clock, Crown, Sparkles, Loader2, ChevronRight,
  CheckCircle2, XCircle, AlertCircle, CreditCard,
  BadgeCheck, Receipt, User, TrendingUp, Tag
} from 'lucide-react'
import BottomSheet from '@/components/ui/BottomSheet'
import { useLang } from '@/lib/i18n/useLang'

// ── Types ──────────────────────────────────────────────────

interface VipTier {
  id: string; tierLevel: number; tierName: string
  couponDiscountPct: number; minSpent: number; minVisits: number
}

interface PendingScanItem {
  scanId:          string
  createdAt:       string
  expiresAt:       string
  secondsLeft:     number
  isFirstVisit:    boolean
  hasCoupon:       boolean
  couponDiscountPct?: number
  couponPeakPct?:    number | null
  couponNormalPct?:  number | null
  couponQuietPct?:   number | null
  memberPeakPct:   number
  memberNormalPct: number
  memberQuietPct:  number
  currentScenario: 'PEAK' | 'NORMAL' | 'QUIET' | null
  user: {
    id: string; name: string | null; email: string | null
    tier: string; totalSpent: number
  }
  merchantRelation: {
    visitCount: number; totalSpent: number; isVip: boolean
    lastVisit:  string | null
    vipTier:    { tierName: string; tierLevel: number; couponDiscountPct: number } | null
  } | null
}

interface HistoryItem {
  id:          string
  confirmedAt: string
  amount:      number
  discountAmt: number
  finalAmount: number
  discountPct: number
  scanType:    string
  userName:    string | null
}

interface Props {
  merchantId:      string
  storeName:       string
  merchantStatus:  string
  creditBalance:   number
  lowCreditAlert:  number
  defaultDiscount: number
  vipTiers:        VipTier[]
}

type MainTab = 'pending' | 'history'

const TIER_BADGE: Record<string, string> = {
  STARTER:  'bg-gray-100 text-gray-600',
  BRONZE:   'bg-amber-100 text-amber-700',
  SILVER:   'bg-slate-100 text-slate-600',
  GOLD:     'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-purple-100 text-purple-700',
}

// Scenario colour tokens — badge (Auto pill) + button idle/active states
const SCENARIO_CHIP: Record<'PEAK' | 'NORMAL' | 'QUIET', string> = {
  PEAK:   'bg-red-100  text-red-700',
  NORMAL: 'bg-blue-100 text-blue-700',
  QUIET:  'bg-cyan-100 text-cyan-700',
}
const SCENARIO_BTN: Record<'PEAK' | 'NORMAL' | 'QUIET', { idle: string; active: string }> = {
  PEAK:   { idle: 'bg-red-50   border-red-100  text-red-400',   active: 'bg-red-100  border-red-300  text-red-700'  },
  NORMAL: { idle: 'bg-blue-50  border-blue-100 text-blue-400',  active: 'bg-blue-100 border-blue-300 text-blue-700' },
  QUIET:  { idle: 'bg-cyan-50  border-cyan-100 text-cyan-400',  active: 'bg-cyan-100 border-cyan-300 text-cyan-700' },
}

// ── Confirm Modal Content (outside parent to avoid re-mount) ──

type OverrideScenario = 'PEAK' | 'NORMAL' | 'QUIET' | null

interface ConfirmContentProps {
  item:            PendingScanItem
  defaultDiscount: number
  creditBalance:   number
  loading:         boolean
  onConfirm:       (scanId: string, amount: number, overrideScenario: OverrideScenario) => void
  onReject:        (scanId: string) => void
  onClose:         () => void
}

function ConfirmContent({
  item, defaultDiscount, creditBalance, loading, onConfirm, onReject, onClose
}: ConfirmContentProps) {
  const { t } = useLang()
  const [amount,           setAmount]           = useState('')
  const [overrideScenario, setOverrideScenario] = useState<OverrideScenario>(null)

  const amt      = parseFloat(amount) || 0
  const scanType = item.hasCoupon ? 'COUPON' : 'CHECKIN'

  // Effective scenario: override > system
  const effectiveScenario = overrideScenario ?? item.currentScenario

  // Discount % based on effective scenario + coupon/member matrix
  const discountPct = (() => {
    if (item.hasCoupon) {
      const pk = item.couponPeakPct   ?? item.couponDiscountPct ?? 0
      const nm = item.couponNormalPct ?? item.couponDiscountPct ?? 0
      const qt = item.couponQuietPct  ?? item.couponDiscountPct ?? 0
      if (!effectiveScenario) return item.couponDiscountPct ?? 0
      if (effectiveScenario === 'PEAK')   return pk
      if (effectiveScenario === 'NORMAL') return nm
      return qt
    } else {
      if (!effectiveScenario) return 0
      if (effectiveScenario === 'PEAK')   return item.memberPeakPct
      if (effectiveScenario === 'NORMAL') return item.memberNormalPct
      return item.memberQuietPct
    }
  })()

  // Per-scenario discount pcts (for selector buttons)
  const scenarioPcts = {
    PEAK:   item.hasCoupon ? (item.couponPeakPct   ?? item.couponDiscountPct ?? 0) : item.memberPeakPct,
    NORMAL: item.hasCoupon ? (item.couponNormalPct ?? item.couponDiscountPct ?? 0) : item.memberNormalPct,
    QUIET:  item.hasCoupon ? (item.couponQuietPct  ?? item.couponDiscountPct ?? 0) : item.memberQuietPct,
  } as const

  const discountAmt = +(amt * discountPct / 100).toFixed(2)
  const finalAmount = +(amt - discountAmt).toFixed(2)
  const creditsUsed = discountPct > 0 ? +(amt * 0.15).toFixed(2) : 0

  const mins = String(Math.floor(item.secondsLeft / 60)).padStart(2, '0')
  const secs = String(item.secondsLeft % 60).padStart(2, '0')

  return (
    <div className="px-5 pb-6 space-y-5">

      {/* ── Timer ── */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-1.5 text-xs text-orange-600 bg-orange-50 px-3 py-1.5 rounded-full">
          <Clock className="w-3.5 h-3.5" />
          <span className="font-mono font-bold">{mins}:{secs}</span>
          <span className="text-orange-400">{t.scanRemaining}</span>
        </div>
        {item.hasCoupon && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full">
            <Tag className="w-3.5 h-3.5" />
            <span className="font-semibold">{t.scanCouponApplied}</span>
          </div>
        )}
      </div>

      {/* ── Amount input (FIRST, most important) ── */}
      <div>
        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">
          {t.scanPurchaseAmt}
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-gray-400">RM</span>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            autoFocus
            className="w-full pl-14 pr-4 py-4 text-3xl font-bold text-gray-900 border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      {/* ── Discount preview (shown when amount > 0 and has discount) ── */}
      {amt > 0 && discountPct > 0 && (
        <div className="bg-gray-50 rounded-2xl p-4 space-y-2">
          <div className="flex justify-between text-sm text-gray-600">
            <span>{t.scanOriginalAmt}</span>
            <span className="font-semibold text-gray-900">RM {amt.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="flex items-center gap-1.5 text-emerald-700">
              {item.hasCoupon
                ? <><Tag className="w-3.5 h-3.5" /> {t.scanCouponDiscount} ({discountPct}%)</>
                : <><Crown className="w-3.5 h-3.5" /> {t.scanVipDiscount} ({discountPct}%)</>
              }
            </span>
            <span className="font-semibold text-emerald-600">−RM {discountAmt.toFixed(2)}</span>
          </div>
          <div className="border-t border-gray-200 pt-2 flex justify-between">
            <span className="text-sm font-bold text-gray-900">{t.scanCustomerPays}</span>
            <span className="text-lg font-bold text-blue-600">RM {finalAmount.toFixed(2)}</span>
          </div>
          {creditsUsed > 0 && (
            <div className="flex justify-between text-xs text-gray-400 pt-1 border-t border-gray-100">
              <span>{t.scanCreditsDeducted}</span>
              <span>RM {creditsUsed.toFixed(2)}</span>
            </div>
          )}
        </div>
      )}

      {/* ── Check-in only (no discount) ── */}
      {amt > 0 && discountPct === 0 && (
        <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
          <span className="text-sm text-gray-600">{t.scanCustomerPays}</span>
          <span className="text-xl font-bold text-gray-900">RM {amt.toFixed(2)}</span>
        </div>
      )}

      {/* ── Customer info ── */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-3">
        {/* User row */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm">
            <span className="text-white font-bold text-base">
              {(item.user.name || 'U')[0].toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold text-gray-900 truncate">{item.user.name ?? 'Unknown'}</p>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${TIER_BADGE[item.user.tier] ?? TIER_BADGE.STARTER}`}>
                {item.user.tier}
              </span>
            </div>
            <p className="text-xs text-gray-400 truncate">{item.user.email}</p>
          </div>
        </div>

        {/* Relationship stats */}
        {item.isFirstVisit ? (
          <div className="flex items-center gap-2 bg-emerald-50 rounded-xl px-3 py-2">
            <Sparkles className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <p className="text-sm font-semibold text-emerald-800">{t.scanFirstVisitModal}</p>
          </div>
        ) : item.merchantRelation && (
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-gray-50 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold text-gray-900">{item.merchantRelation.visitCount}</p>
              <p className="text-[10px] text-gray-500">{t.scanVisitsHere}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-2.5 text-center">
              <p className="text-lg font-bold text-gray-900">RM {item.merchantRelation.totalSpent.toFixed(0)}</p>
              <p className="text-[10px] text-gray-500">{t.scanSpentHere}</p>
            </div>
          </div>
        )}

        {/* VIP status */}
        {item.merchantRelation?.isVip && item.merchantRelation.vipTier && (
          <div className="flex items-center gap-2 bg-amber-50 rounded-xl px-3 py-2">
            <Crown className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <div>
              <p className="text-xs font-bold text-amber-800">{item.merchantRelation.vipTier.tierName}</p>
              <p className="text-xs text-amber-600">{item.merchantRelation.vipTier.couponDiscountPct}% {t.scanMemberDiscount}</p>
            </div>
          </div>
        )}

        {/* Next tier progress */}
        {!item.isFirstVisit && item.merchantRelation && !item.merchantRelation.isVip && (
          <div className="flex items-center gap-2 bg-blue-50 rounded-xl px-3 py-2">
            <TrendingUp className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
            <p className="text-xs text-blue-700">{t.scanUnlockVip}</p>
          </div>
        )}
      </div>

      {/* ── Scenario selector ── */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t.scanScenario}</p>

        {/* Auto — full-width, badge shows what's active right now */}
        <button
          type="button"
          onClick={() => setOverrideScenario(null)}
          className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border-2 transition-colors text-sm font-semibold ${
            overrideScenario === null
              ? 'border-gray-700 bg-gray-50 text-gray-900'
              : 'border-gray-100 bg-white text-gray-400 hover:border-gray-200 hover:text-gray-600'
          }`}
        >
          <span>{t.scanScenarioAuto}</span>
          {item.currentScenario ? (
            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${SCENARIO_CHIP[item.currentScenario]}`}>
              {t.scanScenarioNow} · {
                item.currentScenario === 'PEAK'   ? t.scenarioPeak   :
                item.currentScenario === 'NORMAL' ? t.scenarioNormal :
                                                    t.scenarioQuiet
              } · {scenarioPcts[item.currentScenario]}%
            </span>
          ) : (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-400 font-semibold">{t.scenarioClosed}</span>
          )}
        </button>

        {/* Peak / Normal / Quiet */}
        <div className="grid grid-cols-3 gap-1.5">
          {(['PEAK', 'NORMAL', 'QUIET'] as const).map(s => (
            <button
              key={s}
              type="button"
              onClick={() => setOverrideScenario(s)}
              className={`py-2.5 px-1 rounded-xl border-2 flex flex-col items-center gap-0.5 transition-colors ${
                overrideScenario === s ? SCENARIO_BTN[s].active : SCENARIO_BTN[s].idle
              }`}
            >
              <span className="text-[11px] font-semibold leading-none">
                {s === 'PEAK' ? t.scenarioPeak : s === 'NORMAL' ? t.scenarioNormal : t.scenarioQuiet}
              </span>
              <span className="text-sm font-bold leading-none">
                {scenarioPcts[s] > 0 ? `${scenarioPcts[s]}%` : '—'}
              </span>
            </button>
          ))}
        </div>

        {overrideScenario && (
          <p className="text-[10px] text-amber-600 font-medium">⚠ {t.scanScenarioOverride}</p>
        )}
      </div>

      {/* ── Action buttons ── */}
      <div className="flex gap-3">
        <button
          onClick={() => onReject(item.scanId)}
          disabled={loading}
          className="flex-1 border-2 border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-500 font-semibold py-3.5 rounded-2xl text-sm transition-colors disabled:opacity-50"
        >
          {t.scanDecline}
        </button>
        <button
          onClick={() => amt > 0 && onConfirm(item.scanId, amt, overrideScenario)}
          disabled={loading || amt <= 0}
          className="flex-[2] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2 transition-colors shadow-sm shadow-emerald-200"
        >
          {loading
            ? <Loader2 className="w-4 h-4 animate-spin" />
            : <><BadgeCheck className="w-4 h-4" /> {t.scanConfirmBtn}</>
          }
        </button>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────

export default function ScanClient({
  merchantId, storeName, merchantStatus,
  creditBalance, lowCreditAlert, defaultDiscount, vipTiers,
}: Props) {
  const { t, lang } = useLang()
  const [mainTab,      setMainTab]      = useState<MainTab>('pending')
  const [pending,      setPending]      = useState<PendingScanItem[]>([])
  const [history,      setHistory]      = useState<HistoryItem[]>([])
  const [pendCount,    setPendCount]    = useState(0)
  const [polling,      setPolling]      = useState(false)
  const [selectedScan, setSelectedScan] = useState<PendingScanItem | null>(null)
  const [loading,      setLoading]      = useState(false)
  const [successMsg,   setSuccessMsg]   = useState('')
  const pollRef = useRef<NodeJS.Timeout | null>(null)

  const lowCredit = creditBalance < lowCreditAlert

  // ── Fetch pending ────────────────────────────────────────
  const fetchPending = useCallback(async (silent = false) => {
    if (!silent) setPolling(true)
    try {
      const res  = await fetch('/api/merchant/pending')
      const data = await res.json()
      if (res.ok) {
        setPending(data.pending)
        setPendCount(data.count)
      }
    } catch {}
    if (!silent) setPolling(false)
  }, [])

  // ── Fetch history ─────────────────────────────────────────
  const fetchHistory = useCallback(async () => {
    try {
      const res  = await fetch('/api/merchant/history')
      const data = await res.json()
      if (res.ok) setHistory(data.history)
    } catch {}
  }, [])

  // ── Polling (pending tab only) ───────────────────────────
  useEffect(() => {
    if (mainTab === 'pending') {
      fetchPending()
      pollRef.current = setInterval(() => fetchPending(true), 5000)
    } else {
      if (pollRef.current) clearInterval(pollRef.current)
      fetchHistory()
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [mainTab, fetchPending, fetchHistory])

  // ── Confirm ───────────────────────────────────────────────
  const handleConfirm = useCallback(async (scanId: string, amount: number, overrideScenario: OverrideScenario) => {
    setLoading(true)
    try {
      const item = pending.find(p => p.scanId === scanId)
      const res  = await fetch(`/api/merchant/confirm/${scanId}`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          amount,
          ...(overrideScenario ? { overrideScenario } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Failed')

      setSelectedScan(null)
      setSuccessMsg(`✓ ${t.scanConfirmedFor} ${item?.user.name ?? t.scanCustomer}: RM ${amount.toFixed(2)}`)
      setTimeout(() => setSuccessMsg(''), 4000)
      await fetchPending()
    } catch (e: any) {
      alert(e.message)
    } finally {
      setLoading(false)
    }
  }, [pending, fetchPending])

  // ── Reject ────────────────────────────────────────────────
  const handleReject = useCallback(async (scanId: string) => {
    try {
      await fetch(`/api/merchant/reject/${scanId}`, { method: 'POST' })
      setSelectedScan(null)
      await fetchPending()
    } catch {}
  }, [fetchPending])

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-semibold text-gray-900">{t.scanTitle}</h1>
        <p className="text-sm text-gray-500">{t.scanSub}</p>
      </div>

      {/* Low credit warning */}
      {lowCredit && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-800">
            {t.scanLowCredit}{' '}
            <a href="/merchant/dashboard/credit" className="underline font-medium">{t.scanTopUp}</a>
          </p>
        </div>
      )}

      {/* Success toast */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <p className="text-sm text-emerald-800 font-medium">{successMsg}</p>
        </div>
      )}

      {/* Credit pill */}
      <div className="flex items-center gap-2">
        <div className="bg-white border border-gray-100 rounded-full px-3 py-1.5 flex items-center gap-1.5 text-xs text-gray-600 shadow-sm">
          <CreditCard className="w-3.5 h-3.5 text-blue-500" />
          {t.scanCredits}: <span className="font-bold text-gray-900">RM {creditBalance.toFixed(2)}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
        <button
          onClick={() => setMainTab('pending')}
          className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors relative ${
            mainTab === 'pending' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.scanTabPending}
          {pendCount > 0 && (
            <span className="absolute -top-1.5 -right-1 min-w-[20px] h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
              {pendCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setMainTab('history')}
          className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-colors ${
            mainTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t.scanTabHistory}
        </button>
      </div>

      {/* ── Pending Tab ── */}
      {mainTab === 'pending' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              {pendCount} {pendCount !== 1 ? t.scanPendingReqs : t.scanPendingReq}
            </p>
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              {polling && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{t.scanAutoRefresh}</span>
            </div>
          </div>

          {pending.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
              <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Bell className="w-7 h-7 text-gray-300" />
              </div>
              <p className="text-sm font-semibold text-gray-500">{t.scanNoPending}</p>
              <p className="text-xs text-gray-400 mt-1">{t.scanNoPendingSub}</p>
            </div>
          ) : (
            pending.map(item => {
              const mins = String(Math.floor(item.secondsLeft / 60)).padStart(2, '0')
              const secs = String(item.secondsLeft % 60).padStart(2, '0')
              return (
                <button
                  key={item.scanId}
                  onClick={() => setSelectedScan(item)}
                  className="w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-4 text-left hover:border-blue-200 hover:shadow-md transition-all active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    {/* Avatar */}
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                      <span className="text-white font-bold text-xl">
                        {(item.user.name || 'U')[0].toUpperCase()}
                      </span>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-gray-900">{item.user.name ?? t.scanCustomer}</p>
                        {item.isFirstVisit && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 font-bold px-1.5 py-0.5 rounded-full">{t.scanNewBadge}</span>
                        )}
                        {item.merchantRelation?.isVip && (
                          <Crown className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                        )}
                        {item.hasCoupon && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Tag className="w-2.5 h-2.5" /> {t.scanCouponBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {item.merchantRelation
                          ? `${item.merchantRelation.visitCount} ${t.scanVisitsHere} · RM ${item.merchantRelation.totalSpent.toFixed(0)} ${t.scanSpentHere}`
                          : t.scanFirstVisit
                        }
                      </p>
                    </div>

                    {/* Timer */}
                    <div className="flex-shrink-0 text-right">
                      <p className="font-mono text-sm font-bold text-orange-500">{mins}:{secs}</p>
                      <ChevronRight className="w-4 h-4 text-gray-300 ml-auto mt-1" />
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>
      )}

      {/* ── History Tab ── */}
      {mainTab === 'history' && (
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{t.scanRecentTx}</p>
          {history.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
              <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Receipt className="w-7 h-7 text-gray-300" />
              </div>
              <p className="text-sm font-semibold text-gray-500">{t.scanNoHistory}</p>
            </div>
          ) : (
            history.map(item => (
              <div key={item.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-gray-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{item.userName ?? t.scanCustomer}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(item.confirmedAt).toLocaleString(
                          lang === 'zh' ? 'zh-MY' : lang === 'ms' ? 'ms-MY' : 'en-MY',
                          { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">RM {item.finalAmount.toFixed(2)}</p>
                    {item.discountAmt > 0 && (
                      <p className="text-xs text-emerald-600">−RM {item.discountAmt.toFixed(2)}</p>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    item.scanType === 'COUPON'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-100 text-gray-600'
                  }`}>
                    {item.scanType === 'COUPON' ? `🎫 ${t.scanCouponType}` : `✓ ${t.scanCheckinType}`}
                  </span>
                  {item.discountPct > 0 && (
                    <span className="text-[10px] text-gray-400">{t.scanPctOff(item.discountPct)}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── BottomSheet confirm modal ── */}
      <BottomSheet
        open={!!selectedScan}
        onClose={() => !loading && setSelectedScan(null)}
        title={t.scanConfirmTitle}
        persistent={loading}
      >
        {selectedScan && (
          <ConfirmContent
            item={selectedScan}
            defaultDiscount={defaultDiscount}
            creditBalance={creditBalance}
            loading={loading}
            onConfirm={handleConfirm}
            onReject={handleReject}
            onClose={() => setSelectedScan(null)}
          />
        )}
      </BottomSheet>
    </div>
  )
}
