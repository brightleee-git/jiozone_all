'use client'
// src/app/pay/[merchantRef]/PayClient.tsx
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  Store, Crown, CheckCircle2, XCircle, Clock,
  Loader2, ChevronRight, X, Sparkles, ShoppingBag,
  ArrowLeft, BadgeCheck, Tag, ChevronDown, ChevronUp,
  Zap, Sun, Moon, TrendingUp,
} from 'lucide-react'
import ScheduleGrid, { type ScheduleSlot } from '@/components/ui/ScheduleGrid'

// ── Types ──────────────────────────────────────────────────

interface Merchant {
  id: string; storeName: string; slug: string | null
  city: string; logoUrl: string | null
}
interface UserInfo {
  id: string; name: string; email: string; tier: string
}
interface MerchantRelation {
  visitCount: number; totalSpent: number; isVip: boolean
  vipTier: { tierName: string; tierLevel: number; couponDiscountPct: number } | null
}
interface DiscountInfo {
  scenario:       'PEAK' | 'NORMAL' | 'QUIET' | null
  discountPct:    number
  discountSource: string
  hasSchedule:    boolean
  nextQuiet:      { hour: number; label: string } | null
}
interface CouponInfo {
  id: string; discountPct: number; expiresAt: string
  peakPct: number | null; normalPct: number | null; quietPct: number | null
}
interface VipTierInfo {
  id: string; tierLevel: number; tierName: string
  minSpent: number; minVisits: number
  peakPct: number; normalPct: number; quietPct: number
}
interface NonVipMatrix {
  peakPct: number; normalPct: number; quietPct: number
}
interface PurchaseResult {
  amount: number; discountAmt: number; finalAmount: number; discountPct: number
}

type Stage = 'ready' | 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'expired' | 'error'

const TIER_BADGE: Record<string, string> = {
  STARTER:  'bg-gray-100 text-gray-600',
  BRONZE:   'bg-amber-100 text-amber-700',
  SILVER:   'bg-slate-100 text-slate-600',
  GOLD:     'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-purple-100 text-purple-700',
}

const SCENARIO_ICON: Record<string, React.ReactNode> = {
  PEAK:   <Zap className="w-3.5 h-3.5 text-red-500" />,
  NORMAL: <Sun className="w-3.5 h-3.5 text-blue-500" />,
  QUIET:  <Moon className="w-3.5 h-3.5 text-emerald-500" />,
}

// ── Per-scenario row ───────────────────────────────────────

function ScenarioRow({ label, icon, pct, highlight }: {
  label: string; icon: React.ReactNode; pct: number; highlight?: boolean
}) {
  return (
    <div className={`flex items-center justify-between py-1 ${highlight ? 'font-semibold' : ''}`}>
      <span className="flex items-center gap-1.5 text-xs text-gray-500">
        {icon} {label}
      </span>
      <span className={`text-xs font-bold ${pct > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>
        {pct > 0 ? `${pct}% off` : 'No discount'}
      </span>
    </div>
  )
}

// ── Member Discount Section ────────────────────────────────

function MemberSection({
  discount, merchantRelation, vipTiers, nonVipMatrix, schedule, selected, onSelect,
}: {
  discount:         DiscountInfo
  merchantRelation: MerchantRelation | null
  vipTiers:         VipTierInfo[]
  nonVipMatrix:     NonVipMatrix
  schedule:         ScheduleSlot[]
  selected:         boolean
  onSelect:         () => void
}) {
  const [open, setOpen] = useState(false)
  const now              = new Date()
  const currentHour      = now.getHours()
  const currentDayOfWeek = now.getDay()
  const currentTierLevel = merchantRelation?.vipTier?.tierLevel ?? 0

  // Live scenario from schedule (overrides SSR discount.scenario)
  const liveScenario: 'PEAK' | 'NORMAL' | 'QUIET' | null = (() => {
    if (schedule.length > 0) {
      const slot = schedule.find(
        s => s.dayOfWeek === currentDayOfWeek && s.hourSlot === currentHour
      )
      if (!slot || slot.scenarioType === 'CLOSED') return null
      return slot.scenarioType as 'PEAK' | 'NORMAL' | 'QUIET'
    }
    return discount.scenario
  })()

  // Live discount pct for the user's current tier
  const activeTier = vipTiers.find(t => t.tierLevel === currentTierLevel)
  const tierMatrix = activeTier
    ? { peakPct: activeTier.peakPct, normalPct: activeTier.normalPct, quietPct: activeTier.quietPct }
    : { peakPct: nonVipMatrix.peakPct, normalPct: nonVipMatrix.normalPct, quietPct: nonVipMatrix.quietPct }

  const liveDiscountPct = (() => {
    if (!liveScenario) return 0
    if (liveScenario === 'PEAK')   return tierMatrix.peakPct
    if (liveScenario === 'NORMAL') return tierMatrix.normalPct
    if (liveScenario === 'QUIET')  return tierMatrix.quietPct
    return 0
  })()

  // Find next tier to unlock
  const nextTier = vipTiers.find(t => t.tierLevel > currentTierLevel)

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        selected ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'
      }`}
    >
      {/* Header row — tap to select */}
      <button className="w-full p-4 text-left" onClick={onSelect}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 transition-colors ${
              selected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
            }`}>
              {selected && <div className="w-full h-full rounded-full bg-white scale-[0.4]" />}
            </div>
            <span className="text-sm font-semibold text-gray-700">Member Discount</span>
          </div>
          <span className={`text-sm font-bold ${liveDiscountPct > 0 ? 'text-blue-600' : 'text-gray-400'}`}>
            {liveDiscountPct > 0 ? `${liveDiscountPct}% off` : 'No discount now'}
          </span>
        </div>

        {/* Scenario indicator */}
        {discount.hasSchedule && liveScenario && (
          <div className="mt-1.5 ml-6 flex items-center gap-1">
            {SCENARIO_ICON[liveScenario]}
            <span className="text-[10px] text-gray-400 capitalize">{liveScenario.toLowerCase()} hour</span>
            {discount.nextQuiet && liveScenario === 'PEAK' && (
              <span className="text-[10px] text-gray-400">
                · Better rate at {discount.nextQuiet.label}
              </span>
            )}
          </div>
        )}
      </button>

      {/* View tiers toggle */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full px-4 pb-3 flex items-center gap-1 text-[11px] text-blue-500 font-medium"
      >
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        View member tiers
      </button>

      {/* Tier breakdown */}
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-gray-100 pt-3">

          {/* Next tier progress */}
          {nextTier && (
            <div className="bg-amber-50 rounded-xl p-3 flex items-start gap-2">
              <TrendingUp className="w-3.5 h-3.5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800">
                <span className="font-semibold">Next: {nextTier.tierName}</span>
                {' '}— spend RM {nextTier.minSpent.toFixed(0)} &amp; visit {nextTier.minVisits}x
              </div>
            </div>
          )}

          {/* Schedule grid — shows current tier's discounts by hour */}
          {schedule.length > 0 && (() => {
            // Pick the discount for the user's current tier
            const activeTier = vipTiers.find(t => t.tierLevel === currentTierLevel)
            const d = activeTier
              ? { peakPct: activeTier.peakPct, normalPct: activeTier.normalPct, quietPct: activeTier.quietPct }
              : { peakPct: nonVipMatrix.peakPct, normalPct: nonVipMatrix.normalPct, quietPct: nonVipMatrix.quietPct }
            return (
              <ScheduleGrid
                slots={schedule}
                discounts={d}
                currentHour={currentHour}
                currentDayOfWeek={currentDayOfWeek}
              />
            )
          })()}

          {/* Non-VIP row */}
          <div className={`rounded-xl p-3 space-y-1 ${currentTierLevel === 0 ? 'bg-blue-50 ring-1 ring-blue-200' : 'bg-gray-50'}`}>
            <p className="text-xs font-semibold text-gray-600 mb-1.5">
              Standard {currentTierLevel === 0 && <span className="text-blue-600">(you)</span>}
            </p>
            <ScenarioRow label="Peak"   icon={SCENARIO_ICON.PEAK}   pct={nonVipMatrix.peakPct} />
            <ScenarioRow label="Normal" icon={SCENARIO_ICON.NORMAL} pct={nonVipMatrix.normalPct} />
            <ScenarioRow label="Quiet"  icon={SCENARIO_ICON.QUIET}  pct={nonVipMatrix.quietPct} />
          </div>

          {vipTiers.map(tier => {
            const isCurrentTier = tier.tierLevel === currentTierLevel
            return (
              <div key={tier.id} className={`rounded-xl p-3 space-y-1 ${isCurrentTier ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-gray-50'}`}>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Crown className="w-3 h-3 text-amber-500" />
                  <p className="text-xs font-semibold text-gray-700">
                    {tier.tierName}
                    {isCurrentTier && <span className="text-amber-600 ml-1">(you)</span>}
                  </p>
                  <span className="text-[10px] text-gray-400 ml-auto">
                    RM{tier.minSpent.toFixed(0)} / {tier.minVisits}x
                  </span>
                </div>
                <ScenarioRow label="Peak"   icon={SCENARIO_ICON.PEAK}   pct={tier.peakPct} />
                <ScenarioRow label="Normal" icon={SCENARIO_ICON.NORMAL} pct={tier.normalPct} />
                <ScenarioRow label="Quiet"  icon={SCENARIO_ICON.QUIET}  pct={tier.quietPct} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Coupon Section ─────────────────────────────────────────

function CouponSection({
  coupon, scenario, schedule, selected, onSelect,
}: {
  coupon:   CouponInfo
  scenario: 'PEAK' | 'NORMAL' | 'QUIET' | null
  schedule: ScheduleSlot[]
  selected: boolean
  onSelect: () => void
}) {
  const [open,     setOpen]     = useState(false)
  const [gridOpen, setGridOpen] = useState(false)
  const now              = new Date()
  const currentHour      = now.getHours()
  const currentDayOfWeek = now.getDay()

  // Live scenario from schedule — overrides SSR-computed scenario
  const liveScenario: 'PEAK' | 'NORMAL' | 'QUIET' | null = (() => {
    if (schedule.length === 0) return scenario
    const slot = schedule.find(
      s => s.dayOfWeek === currentDayOfWeek && s.hourSlot === currentHour
    )
    if (!slot || slot.scenarioType === 'CLOSED') return null
    return slot.scenarioType as 'PEAK' | 'NORMAL' | 'QUIET'
  })()

  // Coupon per-scenario discounts (fallback to base discountPct for old coupons)
  const peakPct   = coupon.peakPct   ?? coupon.discountPct
  const normalPct = coupon.normalPct ?? coupon.discountPct
  const quietPct  = coupon.quietPct  ?? coupon.discountPct

  // Current discount based on LIVE scenario
  const currentPct = (() => {
    if (!liveScenario) return 0
    if (liveScenario === 'PEAK')   return peakPct
    if (liveScenario === 'NORMAL') return normalPct
    if (liveScenario === 'QUIET')  return quietPct
    return coupon.discountPct
  })()

  // Max available across scenarios
  const maxPct = Math.max(peakPct, normalPct, quietPct)

  const expires = new Date(coupon.expiresAt).toLocaleDateString('en-MY', {
    day: 'numeric', month: 'short', year: 'numeric',
  })

  return (
    <div className={`rounded-2xl border transition-colors ${
      selected ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 bg-white'
    }`}>
      {/* Header row — tap to select */}
      <button className="w-full p-4 text-left" onClick={onSelect}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 transition-colors ${
              selected ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300'
            }`}>
              {selected && <div className="w-full h-full rounded-full bg-white scale-[0.4]" />}
            </div>
            <Tag className={`w-3.5 h-3.5 ${selected ? 'text-emerald-600' : 'text-gray-400'}`} />
            <span className="text-sm font-semibold text-gray-700">Coupon</span>
          </div>
          <div className="text-right">
            <p className={`text-sm font-bold ${currentPct > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>
              {currentPct > 0 ? `${currentPct}% off` : 'No discount now'}
            </p>
            {maxPct > currentPct && (
              <p className="text-[10px] text-gray-400">up to {maxPct}%</p>
            )}
          </div>
        </div>
        <p className="text-[10px] text-gray-400 mt-1 ml-6">Expires {expires}</p>
      </button>

      {/* First toggle — scenario summary */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full px-4 pb-3 flex items-center gap-1 text-[11px] text-emerald-600 font-medium"
      >
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        View per-hour discounts
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-3">
          {/* 3-row scenario summary */}
          <div className="space-y-1">
            <ScenarioRow
              label="Peak"   icon={SCENARIO_ICON.PEAK}
              pct={peakPct}
              highlight={liveScenario === 'PEAK'}
            />
            <ScenarioRow
              label="Normal" icon={SCENARIO_ICON.NORMAL}
              pct={normalPct}
              highlight={liveScenario === 'NORMAL'}
            />
            <ScenarioRow
              label="Quiet"  icon={SCENARIO_ICON.QUIET}
              pct={quietPct}
              highlight={liveScenario === 'QUIET'}
            />
          </div>

          {/* Second toggle — full schedule grid */}
          {schedule.length > 0 && (
            <>
              <button
                onClick={() => setGridOpen(v => !v)}
                className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 font-medium"
              >
                {gridOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                View schedule
              </button>
              {gridOpen && (
                <ScheduleGrid
                  slots={schedule}
                  discounts={{ peakPct, normalPct, quietPct }}
                  currentHour={currentHour}
                  currentDayOfWeek={currentDayOfWeek}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────

export default function PayClient({
  merchant, user, merchantRelation, discount, coupons, vipTiers, nonVipMatrix, schedule,
}: {
  merchant:         Merchant
  user:             UserInfo
  merchantRelation: MerchantRelation | null
  discount:         DiscountInfo
  coupons:          CouponInfo[]
  vipTiers:         VipTierInfo[]
  nonVipMatrix:     NonVipMatrix
  schedule:         ScheduleSlot[]
}) {
  const [stage,            setStage]            = useState<Stage>('ready')
  const [scanId,           setScanId]           = useState<string | null>(null)
  const [expiresAt,        setExpiresAt]        = useState<Date | null>(null)
  const [secondsLeft,      setSecondsLeft]      = useState(600)
  const [loading,          setLoading]          = useState(false)
  const [errorMsg,         setErrorMsg]         = useState('')
  const [purchaseResult,   setPurchaseResult]   = useState<PurchaseResult | null>(null)

  // ── Auto-select highest discount on load ──────────────────
  const [selectedCouponId, setSelectedCouponId] = useState<string | null>(() => {
    // Live scenario from schedule
    const now  = new Date()
    const hour = now.getHours()
    const dow  = now.getDay()
    const slot = schedule.find(s => s.dayOfWeek === dow && s.hourSlot === hour)
    const scenario: 'PEAK' | 'NORMAL' | 'QUIET' | null =
      (!slot || slot.scenarioType === 'CLOSED') ? null
      : slot.scenarioType as 'PEAK' | 'NORMAL' | 'QUIET'

    // Member discount for current tier + scenario
    const currentTierLevel = merchantRelation?.vipTier?.tierLevel ?? 0
    const activeTier  = vipTiers.find(t => t.tierLevel === currentTierLevel)
    const matrix      = activeTier ?? nonVipMatrix
    const memberPct   = !scenario ? 0
      : scenario === 'PEAK'   ? matrix.peakPct
      : scenario === 'NORMAL' ? matrix.normalPct
      : matrix.quietPct

    // Find coupon with highest discount for this scenario
    let bestId:  string | null = null
    let bestPct: number        = memberPct   // member discount is the baseline

    for (const c of coupons) {
      const pk = c.peakPct   ?? c.discountPct
      const nm = c.normalPct ?? c.discountPct
      const qt = c.quietPct  ?? c.discountPct
      const pct = !scenario ? c.discountPct
        : scenario === 'PEAK'   ? pk
        : scenario === 'NORMAL' ? nm
        : qt
      if (pct > bestPct) { bestPct = pct; bestId = c.id }
    }

    return bestId   // null = member wins or no coupons
  })
  const pollRef = useRef<NodeJS.Timeout | null>(null)

  // ── Countdown ────────────────────────────────────────────
  useEffect(() => {
    if (stage !== 'pending' || !expiresAt) return
    const tick = setInterval(() => {
      const left = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left === 0) { setStage('expired'); clearInterval(tick) }
    }, 1000)
    return () => clearInterval(tick)
  }, [stage, expiresAt])

  // ── Polling ───────────────────────────────────────────────
  useEffect(() => {
    if (stage !== 'pending' || !scanId) {
      if (pollRef.current) clearInterval(pollRef.current)
      return
    }
    pollRef.current = setInterval(async () => {
      try {
        const res  = await fetch(`/api/pay/status/${scanId}`)
        const data = await res.json()
        if (!res.ok) return
        if (data.status === 'CONFIRMED') {
          clearInterval(pollRef.current!)
          setPurchaseResult(data.purchase)
          setStage('confirmed')
        } else if (['REJECTED', 'CANCELLED', 'EXPIRED'].includes(data.status)) {
          clearInterval(pollRef.current!)
          setStage(data.status.toLowerCase() as Stage)
        }
      } catch {}
    }, 4000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [stage, scanId])

  // ── Request ───────────────────────────────────────────────
  const handleRequest = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const res  = await fetch('/api/pay/request', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          merchantId: merchant.id,
          couponId:   selectedCouponId ?? undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Request failed')
      setScanId(data.scanId)
      setExpiresAt(new Date(data.expiresAt))
      setSecondsLeft(600)
      setStage('pending')
    } catch (e: any) {
      setErrorMsg(e.message)
      setStage('error')
    } finally {
      setLoading(false)
    }
  }

  // ── Cancel ────────────────────────────────────────────────
  const handleCancel = async () => {
    if (!scanId) return
    try { await fetch(`/api/pay/cancel/${scanId}`, { method: 'POST' }) } catch {}
    setStage('cancelled')
  }

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const secs = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-sm mx-auto px-4 py-4 flex items-center gap-3">
          <Link href={`/${merchant.slug ?? merchant.id}`} className="text-gray-400 hover:text-gray-600">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2.5 flex-1">
            {merchant.logoUrl ? (
              <img src={merchant.logoUrl} alt="" className="w-8 h-8 rounded-lg object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <Store className="w-4 h-4 text-blue-500" />
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-gray-900 leading-tight">{merchant.storeName}</p>
              <p className="text-xs text-gray-400">{merchant.city}</p>
            </div>
          </div>
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-xs">j</span>
          </div>
        </div>
      </div>

      <div className="max-w-sm mx-auto px-4 py-5 space-y-4">

        {/* ── STAGE: Ready ── */}
        {stage === 'ready' && (
          <>
            {/* User card */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
              <p className="text-xs text-gray-400">Checking in as</p>

              {/* User row */}
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-lg">
                    {(user.name || 'U')[0].toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-gray-900 truncate">{user.name}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${TIER_BADGE[user.tier] ?? TIER_BADGE.STARTER}`}>
                      {user.tier}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 truncate">{user.email}</p>
                </div>
              </div>

              {/* Relationship */}
              {merchantRelation ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-gray-50 rounded-xl p-2.5 text-center">
                    <p className="text-lg font-bold text-gray-900">{merchantRelation.visitCount}</p>
                    <p className="text-[10px] text-gray-500">visits here</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-2.5 text-center">
                    <p className="text-lg font-bold text-gray-900">RM {merchantRelation.totalSpent.toFixed(0)}</p>
                    <p className="text-[10px] text-gray-500">spent here</p>
                  </div>
                  {merchantRelation.isVip && merchantRelation.vipTier && (
                    <div className="col-span-2 bg-amber-50 rounded-xl p-2.5 flex items-center gap-2">
                      <Crown className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <p className="text-xs font-semibold text-amber-800">
                        {merchantRelation.vipTier.tierName} Member
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  <p className="text-sm font-medium text-emerald-700">First visit! 🎉</p>
                </div>
              )}
            </div>

            {/* ── Discount selection ── */}
            <MemberSection
              discount={discount}
              merchantRelation={merchantRelation}
              vipTiers={vipTiers}
              nonVipMatrix={nonVipMatrix}
              schedule={schedule}
              selected={selectedCouponId === null}
              onSelect={() => setSelectedCouponId(null)}
            />

            {coupons.map(c => (
              <CouponSection
                key={c.id}
                coupon={c}
                scenario={discount.scenario}
                schedule={schedule}
                selected={selectedCouponId === c.id}
                onSelect={() => setSelectedCouponId(c.id)}
              />
            ))}

            {errorMsg && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">{errorMsg}</div>
            )}

            {/* CTA */}
            <button
              onClick={handleRequest}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-4 rounded-2xl text-base flex items-center justify-center gap-2 shadow-sm"
            >
              {loading
                ? <Loader2 className="w-5 h-5 animate-spin" />
                : <><BadgeCheck className="w-5 h-5" /> Request Check-in</>
              }
            </button>
            <p className="text-center text-xs text-gray-400">
              Merchant will confirm and enter the amount
            </p>
          </>
        )}

        {/* ── STAGE: Pending ── */}
        {stage === 'pending' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-4">
              <div className="relative w-20 h-20 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-blue-100" />
                <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Store className="w-7 h-7 text-blue-500" />
                </div>
              </div>
              <div>
                <h2 className="font-bold text-gray-900 text-lg">Waiting for merchant</h2>
                <p className="text-sm text-gray-500 mt-1">
                  Show this to <span className="font-semibold text-gray-700">{merchant.storeName}</span>
                </p>
              </div>
              {selectedCouponId && (
                <div className="bg-emerald-50 rounded-xl px-4 py-2.5 inline-flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm text-emerald-700 font-medium">Coupon attached</span>
                </div>
              )}
              <div className="inline-flex items-center gap-2 bg-gray-50 rounded-full px-4 py-2">
                <Clock className="w-4 h-4 text-gray-400" />
                <span className="font-mono text-sm font-bold text-gray-700">{mins}:{secs}</span>
                <span className="text-xs text-gray-400">remaining</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold">{(user.name || 'U')[0].toUpperCase()}</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-gray-900">{user.name}</p>
                <p className="text-xs text-gray-500">
                  {merchantRelation
                    ? `${merchantRelation.visitCount} visits · RM ${merchantRelation.totalSpent.toFixed(0)} spent`
                    : 'First visit'
                  }
                </p>
              </div>
              {merchantRelation?.isVip && merchantRelation.vipTier && (
                <div className="flex items-center gap-1 bg-amber-50 rounded-lg px-2 py-1">
                  <Crown className="w-3.5 h-3.5 text-amber-600" />
                  <span className="text-xs font-semibold text-amber-700">{merchantRelation.vipTier.tierName}</span>
                </div>
              )}
            </div>

            <button onClick={handleCancel}
              className="w-full border border-gray-200 text-gray-500 hover:text-red-500 hover:border-red-200 font-medium py-3 rounded-2xl text-sm transition-colors flex items-center justify-center gap-2">
              <X className="w-4 h-4" /> Cancel request
            </button>
          </div>
        )}

        {/* ── STAGE: Confirmed ── */}
        {stage === 'confirmed' && purchaseResult && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
                <h2 className="text-xl font-bold text-emerald-900">Check-in confirmed!</h2>
                <p className="text-sm text-emerald-700 mt-1">{merchant.storeName}</p>
              </div>
              <div className="p-5 space-y-2.5 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Purchase amount</span>
                  <span className="font-semibold text-gray-900">RM {purchaseResult.amount.toFixed(2)}</span>
                </div>
                {purchaseResult.discountAmt > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Your discount ({purchaseResult.discountPct}%)</span>
                    <span className="font-semibold">−RM {purchaseResult.discountAmt.toFixed(2)}</span>
                  </div>
                )}
                <div className="border-t border-gray-100 pt-2.5 flex justify-between font-bold text-base">
                  <span>You paid</span>
                  <span className="text-blue-700">RM {purchaseResult.finalAmount.toFixed(2)}</span>
                </div>
              </div>
              {merchantRelation && (
                <div className="px-5 pb-5">
                  <div className="bg-gray-50 rounded-xl p-3 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <p className="text-xs text-gray-600">
                      Total at {merchant.storeName}:{' '}
                      <span className="font-semibold text-gray-900">
                        RM {(merchantRelation.totalSpent + purchaseResult.amount).toFixed(2)}
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </div>
            <Link href="/user/dashboard/purchases"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-2xl text-sm flex items-center justify-center gap-2">
              View my purchases <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* ── STAGE: Rejected ── */}
        {stage === 'rejected' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-6 text-center">
              <XCircle className="w-12 h-12 text-red-400 mx-auto mb-3" />
              <h2 className="font-bold text-gray-900">Request declined</h2>
              <p className="text-sm text-gray-500 mt-1">Please check with the merchant.</p>
            </div>
            <button onClick={() => setStage('ready')}
              className="w-full bg-gray-800 text-white font-semibold py-3.5 rounded-2xl text-sm">
              Try again
            </button>
          </div>
        )}

        {/* ── STAGE: Cancelled / Expired ── */}
        {(stage === 'cancelled' || stage === 'expired') && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center">
              <Clock className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h2 className="font-bold text-gray-900">
                {stage === 'expired' ? 'Request expired' : 'Request cancelled'}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {stage === 'expired' ? 'No response in 10 minutes.' : 'You cancelled the request.'}
              </p>
            </div>
            <button onClick={() => setStage('ready')}
              className="w-full bg-blue-600 text-white font-semibold py-3.5 rounded-2xl text-sm">
              Request again
            </button>
          </div>
        )}

        {/* ── STAGE: Error ── */}
        {stage === 'error' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-6 text-center">
              <XCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <p className="font-semibold text-gray-900">Something went wrong</p>
              <p className="text-sm text-gray-500 mt-1">{errorMsg}</p>
            </div>
            <button onClick={() => setStage('ready')}
              className="w-full bg-gray-800 text-white font-semibold py-3.5 rounded-2xl text-sm">
              Try again
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
