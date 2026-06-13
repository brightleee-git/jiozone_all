'use client'
// src/app/[slug]/StorePageClient.tsx

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, Clock, Phone, MessageCircle, Share2, QrCode, ChevronRight,
  Copy, Check, Lock, LogIn, Ticket, ChevronDown, Loader2,
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import { MerchantCouponCard } from '@/components/MerchantCouponCard'

// ─── Types ────────────────────────────────────────────────

export interface ScheduleGridCell {
  scenario:    'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED'
  discountPct: number
}

export interface ScheduleGrid {
  days: string[]                                           // e.g. ["Mon","Tue","Wed","Thu","Fri"]
  rows: Array<{ hour: number; cells: ScheduleGridCell[] }>
}

export interface OccupiedSlot {
  merchantName: string
  logoUrl:      string | null
  discountPct:  number
}

export interface ClaimInfo {
  sharerId:         string
  sharerName:       string
  maxDiscount:      number
  peakPct:          number
  normalPct:        number
  quietPct:         number
  scheduleWeekday:  ScheduleGrid | null
  scheduleWeekend:  ScheduleGrid | null
  slots:            { total: number; used: number } | null
  occupiedSlots:    OccupiedSlot[]
  state:            'not_logged_in' | 'own_link' | 'already_claimed' | 'slots_full' | 'share_limit' | 'eligible'
}

export interface StoreMerchant {
  id:             string
  slug:           string
  storeName:      string
  storeNameZh:    string | null
  storeNameMs:    string | null
  category:       string
  subCategory:    string | null
  address:        string
  city:           string | null
  state:          string | null
  descriptionEn:  string | null
  descriptionZh:  string | null
  descriptionMs:  string | null
  businessHours:  string | null
  halalStatus:    string
  contactNumber:  string
  whatsappNumber: string | null
  preferredLang:  string
  logoUrl:        string | null
  bannerUrl:      string | null
  galleryUrls:    string[]
}

interface Props {
  merchant:   StoreMerchant
  isOwner:    boolean
  userId:     string | null
  isCustomer: boolean
  claimInfo:  ClaimInfo | null
}

// ─── Halal Badge ──────────────────────────────────────────

function HalalBadge({ status }: { status: string }) {
  if (status === 'HALAL_MALAY_OWNER') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-green-100 text-green-800 border border-green-200">
        ✓ Halal
      </span>
    )
  }
  if (status === 'HALAL_NON_MALAY_OWNER') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 text-teal-800 border border-teal-200">
        ✓ Halal
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-500 border border-gray-200">
      Non-Halal
    </span>
  )
}

// ─── Placeholder section ──────────────────────────────────

function PlaceholderSection({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-xl border border-dashed border-gray-200">
      <div className="flex items-center gap-2 text-gray-400 text-sm">
        {icon}
        <span>{label}</span>
      </div>
      <ChevronRight className="w-4 h-4 text-gray-300" />
    </div>
  )
}


// ─── Schedule helpers ─────────────────────────────────────

function fmtHour(h: number): string {
  if (h === 0)  return '12am'
  if (h === 12) return '12pm'
  if (h < 12)   return `${h}am`
  return `${h - 12}pm`
}

const CELL_CFG: Record<
  ScheduleGridCell['scenario'],
  { bg: string; text: string; border: string; dot: string }
> = {
  PEAK:   { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', dot: 'bg-orange-400' },
  NORMAL: { bg: 'bg-blue-100',   text: 'text-blue-700',   border: 'border-blue-200',   dot: 'bg-blue-400'   },
  QUIET:  { bg: 'bg-green-100',  text: 'text-green-700',  border: 'border-green-200',  dot: 'bg-green-400'  },
  CLOSED: { bg: 'bg-gray-100',   text: 'text-gray-300',   border: 'border-transparent', dot: 'bg-gray-200'  },
}

function ScheduleGridView({ grid }: { grid: ScheduleGrid }) {
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-[10px] border-separate border-spacing-y-0.5 border-spacing-x-0.5">
        <thead>
          <tr>
            <th className="w-9" />
            {grid.days.map(day => (
              <th key={day} className="text-center text-gray-500 font-semibold pb-1 min-w-[28px]">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map(({ hour, cells }) => (
            <tr key={hour}>
              <td className="text-right text-gray-400 pr-1.5 font-mono tabular-nums align-middle whitespace-nowrap">
                {fmtHour(hour)}
              </td>
              {cells.map((cell, ci) => {
                const cfg = CELL_CFG[cell.scenario]
                return (
                  <td
                    key={ci}
                    className={`text-center rounded ${cfg.bg} ${cfg.text} font-bold py-1.5 border ${cfg.border}`}
                  >
                    {cell.scenario === 'CLOSED'
                      ? <span className="text-gray-300 font-normal">—</span>
                      : cell.discountPct > 0
                        ? `${cell.discountPct}%`
                        : <span className="text-[9px] font-normal opacity-60">open</span>
                    }
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ScheduleLegend({
  peakPct, normalPct, quietPct,
  t,
}: {
  peakPct:   number
  normalPct: number
  quietPct:  number
  t: { claimPeak: string; claimNormal: string; claimQuiet: string; claimClosed: string }
}) {
  const items: Array<{ scenario: ScheduleGridCell['scenario']; label: string; pct?: number }> = []

  // Only include PEAK in legend if it has any discount (0% peak = "open, no discount"
  // isn't that useful to call out separately) — but always show if configured
  items.push({ scenario: 'PEAK',   label: t.claimPeak,   pct: peakPct   })
  items.push({ scenario: 'NORMAL', label: t.claimNormal, pct: normalPct })
  items.push({ scenario: 'QUIET',  label: t.claimQuiet,  pct: quietPct  })
  items.push({ scenario: 'CLOSED', label: t.claimClosed })

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 pt-2 border-t border-gray-100/80">
      {items.map(({ scenario, label, pct }) => {
        const cfg = CELL_CFG[scenario]
        return (
          <span key={scenario} className="flex items-center gap-1">
            <span className={`w-2.5 h-2.5 rounded flex-shrink-0 ${cfg.bg} border ${cfg.border}`} />
            <span className="text-[10px] text-gray-500">
              {label}{pct !== undefined ? ` ${pct}%` : ''}
            </span>
          </span>
        )
      })}
    </div>
  )
}

// ─── Coupon Slot Grid ─────────────────────────────────────

function CouponSlotGrid({
  slots,
  occupiedSlots,
  storeName,
  logoUrl,
  normalPct,
  claiming,
  flying,
  justClaimed,
  error,
  onClaim,
  t,
}: {
  slots:         { total: number; used: number }
  occupiedSlots: OccupiedSlot[]
  storeName:     string
  logoUrl:       string | null
  normalPct:     number
  claiming:      boolean
  flying:        boolean
  justClaimed:   boolean
  error:         string
  onClaim:       () => void
  t: {
    claimMySlotsLabel: string; claimConfirmBtn: string
    claimSlotHint: string; claimSlotsFull: string; claimSlotsFullHint: string
    claimSuccess: string; claimViewWallet: string
  }
}) {
  const { total } = slots
  const emptyCount = total - occupiedSlots.length

  // 0.4 s flash on claim tap — instant bright, slow fade back
  const [flashing, setFlashing] = useState(false)
  const handleClaim = () => {
    setFlashing(true)
    setTimeout(() => setFlashing(false), 50)   // un-flash after 1 frame; CSS fades over 0.4 s
    onClaim()
  }

  return (
    <div className="space-y-3 mt-1">

      {/* ── Coupon being offered (disappears after claim) ── */}
      <AnimatePresence>
        {!justClaimed && (
          <motion.div
            key="coupon-preview"
            layoutId="coupon-preview"
            className="rounded-xl border-2 border-dashed border-jio-blue/40 bg-white/70"
            animate={flying ? { scale: 0.85, opacity: 0 } : { scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.28 }}
          >
            <MerchantCouponCard
              merchantName={storeName}
              logoUrl={logoUrl}
              discountPct={normalPct}
              variant="preview"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Claim button OR success banner (sits between coupon and slots) ── */}
      <AnimatePresence mode="wait">
        {justClaimed ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="flex items-center justify-between gap-2 py-2.5 px-3 rounded-xl bg-green-50 border border-green-200"
          >
            <p className="text-sm font-semibold text-green-700">{t.claimSuccess}</p>
            <Link
              href="/user/dashboard/coupons"
              className="text-xs text-jio-blue font-medium whitespace-nowrap"
            >
              {t.claimViewWallet}
            </Link>
          </motion.div>
        ) : emptyCount > 0 ? (
          <motion.div
            key="claim-btn"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.6 }}
          >
            {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
            <button
              onClick={handleClaim}
              disabled={claiming}
              style={{
                backgroundColor: flashing ? '#93c5fd' : '#3B7FE8',
                transition: flashing ? 'background-color 0s' : 'background-color 0.4s ease',
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-white text-sm font-semibold active:scale-95 disabled:opacity-60"
            >
              {claiming
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Ticket className="w-4 h-4" />
              }
              {t.claimConfirmBtn}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* ── My slots grid ── */}
      <div>
        <p className="text-xs font-semibold text-jio-blue mb-2">{t.claimMySlotsLabel}:</p>
        <div className="grid grid-cols-2 gap-2.5">

          {/* Occupied */}
          {occupiedSlots.map((slot, i) => (
            <motion.div
              key={slot.merchantName + i}
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              className="rounded-xl border-2 border-jio-blue/30 bg-white shadow-sm overflow-hidden"
            >
              <MerchantCouponCard
                merchantName={slot.merchantName}
                logoUrl={slot.logoUrl}
                discountPct={slot.discountPct}
                variant="slot"
              />
            </motion.div>
          ))}

          {/* Empty */}
          {Array.from({ length: emptyCount }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="rounded-xl border-2 border-dashed border-gray-200 h-[72px]"
            />
          ))}

        </div>
      </div>

      {/* ── All slots full (not claimed) ── */}
      {emptyCount === 0 && !justClaimed && (
        <div className="px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-xs font-semibold text-amber-700">{t.claimSlotsFull}</p>
          <p className="text-[11px] text-amber-600 mt-0.5">{t.claimSlotsFullHint}</p>
        </div>
      )}

      <p className="text-[10px] text-gray-400 text-center">{t.claimSlotHint}</p>

    </div>
  )
}

// ─── Claim Card ───────────────────────────────────────────

function ClaimCard({
  info,
  merchantId,
  slug,
  storeName,
  logoUrl,
}: {
  info:       ClaimInfo
  merchantId: string
  slug:       string
  storeName:  string
  logoUrl:    string | null
}) {
  const { t } = useLang()
  const [showTimeslots,  setShowTimeslots]  = useState(false)
  const [scheduleTab,    setScheduleTab]    = useState<'weekday' | 'weekend'>(
    info.scheduleWeekday ? 'weekday' : 'weekend'
  )
  const [showSlots,      setShowSlots]      = useState(false)
  const [claiming,       setClaiming]       = useState(false)
  const [flying,         setFlying]         = useState(false)
  const [claimState,     setClaimState]     = useState<ClaimInfo['state'] | 'just_claimed'>(info.state)
  const [localOccupied,  setLocalOccupied]  = useState<OccupiedSlot[]>(info.occupiedSlots)
  const [error,          setError]          = useState('')

  const callbackUrl = encodeURIComponent(
    typeof window !== 'undefined' ? window.location.pathname + window.location.search : `/${slug}`
  )

  const handleClaim = async () => {
    setClaiming(true)   // button → spinner immediately
    setError('')
    try {
      const res = await fetch('/api/user/coupon/claim', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ merchantId, sharerId: info.sharerId }),
      })
      if (res.status === 409) {
        setClaimState('already_claimed')
        return
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? t.claimError)
        return
      }
      // API succeeded — start fly animation (button was visibly loading first)
      setFlying(true)
      // Wait for preview to fade out before the slot appears (no overlap flash)
      await new Promise(r => setTimeout(r, 260))
      setLocalOccupied(prev => [
        ...prev,
        { merchantName: storeName, logoUrl, discountPct: info.maxDiscount },
      ])
      // Wait for slot spring animation to finish
      await new Promise(r => setTimeout(r, 320))
      setClaimState('just_claimed')
    } catch {
      setError(t.claimError)
    } finally {
      setClaiming(false)
    }
  }

  const hasTimeslots = info.peakPct > 0 || info.normalPct > 0 || info.quietPct > 0
  const hasSchedule  = !!(info.scheduleWeekday || info.scheduleWeekend)
  const bothTabs     = !!(info.scheduleWeekday && info.scheduleWeekend)

  return (
    <div className="bg-gradient-to-br from-white to-blue-50 rounded-2xl border border-jio-blue/30 p-4 mb-3 shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 rounded-lg bg-jio-blue/10 flex items-center justify-center">
          <Ticket className="w-4 h-4 text-jio-blue" />
        </div>
        <div>
          <p className="text-xs font-bold text-jio-blue uppercase tracking-wide">{t.claimTitle}</p>
          <p className="text-[11px] text-gray-500">{t.claimSharedBy(info.sharerName)}</p>
        </div>
      </div>

      {/* Discount headline */}
      <p className="text-2xl font-extrabold text-gray-900 mb-1">
        {t.claimUpTo(info.maxDiscount)}
      </p>

      {/* Timeslot breakdown (expandable) */}
      {(hasSchedule || hasTimeslots) && (
        <div className="mb-3">
          <button
            onClick={() => setShowTimeslots(v => !v)}
            className="flex items-center gap-1 text-[11px] text-jio-blue font-medium"
          >
            <ChevronDown
              className="w-3 h-3 transition-transform duration-300"
              style={{ transform: showTimeslots ? 'rotate(180deg)' : 'rotate(0deg)' }}
            />
            {showTimeslots ? t.claimHideTimeslots : t.claimViewTimeslots}
          </button>

          {/* Smooth height — grid-template-rows trick (same as Collapsible.tsx) */}
          <div
            style={{
              display:          'grid',
              gridTemplateRows: showTimeslots ? '1fr' : '0fr',
              transition:       'grid-template-rows 300ms ease',
            }}
          >
          <div style={{ overflow: 'hidden' }}>
            <div className="mt-2">
              {hasSchedule ? (
                /* ── Grid table (per-hour per-day) ── */
                <div>
                  {/* Tab switcher — only when both weekday and weekend exist */}
                  {bothTabs && (
                    <div className="flex gap-1 bg-gray-100/80 rounded-lg p-0.5 mb-2">
                      <button
                        onClick={() => setScheduleTab('weekday')}
                        className={`flex-1 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          scheduleTab === 'weekday'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        {t.claimWeekday}
                      </button>
                      <button
                        onClick={() => setScheduleTab('weekend')}
                        className={`flex-1 py-1 rounded-md text-[11px] font-medium transition-colors ${
                          scheduleTab === 'weekend'
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        {t.claimWeekendPH}
                      </button>
                    </div>
                  )}
                  {/* Grid — active tab wins; init state ensures the existing one is always shown */}
                  {scheduleTab === 'weekday' && info.scheduleWeekday && (
                    <ScheduleGridView grid={info.scheduleWeekday} />
                  )}
                  {scheduleTab === 'weekend' && info.scheduleWeekend && (
                    <ScheduleGridView grid={info.scheduleWeekend} />
                  )}
                  {/* Legend — shown once, below whichever grid is active */}
                  <ScheduleLegend
                    peakPct={info.peakPct}
                    normalPct={info.normalPct}
                    quietPct={info.quietPct}
                    t={t}
                  />
                </div>
              ) : (
                /* ── Fallback: 3 summary cards (no schedule data, but rates set) ── */
                <div className="flex gap-2">
                  {info.peakPct > 0 && (
                    <div className="flex-1 text-center py-1.5 px-2 rounded-lg bg-orange-50 border border-orange-100">
                      <p className="text-[10px] text-orange-600 font-medium">{t.claimPeak}</p>
                      <p className="text-sm font-bold text-orange-700">{info.peakPct}%</p>
                    </div>
                  )}
                  {info.normalPct > 0 && (
                    <div className="flex-1 text-center py-1.5 px-2 rounded-lg bg-blue-50 border border-blue-100">
                      <p className="text-[10px] text-blue-600 font-medium">{t.claimNormal}</p>
                      <p className="text-sm font-bold text-blue-700">{info.normalPct}%</p>
                    </div>
                  )}
                  {info.quietPct > 0 && (
                    <div className="flex-1 text-center py-1.5 px-2 rounded-lg bg-green-50 border border-green-100">
                      <p className="text-[10px] text-green-600 font-medium">{t.claimQuiet}</p>
                      <p className="text-sm font-bold text-green-700">{info.quietPct}%</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>{/* overflow:hidden */}
          </div>{/* grid wrapper */}
        </div>
      )}

      {/* ── State-specific UI ── */}

      {/* Not logged in */}
      {claimState === 'not_logged_in' && (
        <>
          <p className="text-xs text-gray-500 mb-3">{t.claimLoginToGet}</p>
          <div className="flex gap-2">
            <Link href={`/user/login?callbackUrl=${callbackUrl}`}
              className="flex-1 text-center py-2.5 rounded-xl bg-jio-blue text-white text-sm font-semibold active:scale-95 transition-transform">
              {t.shareLoginBtn}
            </Link>
            <Link href={`/user/register?callbackUrl=${callbackUrl}`}
              className="flex-1 text-center py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-semibold active:scale-95 transition-transform">
              {t.shareRegisterBtn}
            </Link>
          </div>
        </>
      )}

      {/* Own link */}
      {claimState === 'own_link' && (
        <p className="text-xs text-gray-400 italic">{t.claimOwnLink}</p>
      )}

      {/* Share limit reached */}
      {claimState === 'share_limit' && (
        <div className="flex items-center gap-2 py-2 px-3 rounded-xl bg-gray-100">
          <Lock className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <p className="text-xs text-gray-500">{t.claimShareLimit}</p>
        </div>
      )}

      {/* Already claimed */}
      {(claimState === 'already_claimed') && (
        <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-green-50 border border-green-200">
          <p className="text-sm font-semibold text-green-700">{t.claimAlreadyClaimed}</p>
          <Link href="/user/dashboard/coupons"
            className="text-xs text-jio-blue font-medium whitespace-nowrap">
            {t.claimViewWallet}
          </Link>
        </div>
      )}

      {/* Eligible — compact first, then slot grid on tap */}
      {claimState === 'eligible' && info.slots && !showSlots && (
        <div className="space-y-3">
          <motion.div
            layoutId="coupon-preview"
            className="rounded-xl border-2 border-dashed border-jio-blue/40 bg-white/70"
          >
            <MerchantCouponCard
              merchantName={storeName}
              logoUrl={logoUrl}
              discountPct={info.maxDiscount}
              variant="preview"
            />
          </motion.div>
          <button
            onClick={() => setShowSlots(true)}
            className="w-full flex items-center justify-center gap-1 py-2 text-sm font-medium text-jio-blue hover:text-blue-700 transition-colors"
          >
            {t.claimShowSlotsBtn}
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Eligible / just_claimed — slot grid */}
      <AnimatePresence>
        {(claimState === 'eligible' || claimState === 'just_claimed') && info.slots && showSlots && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <CouponSlotGrid
              slots={info.slots}
              occupiedSlots={localOccupied}
              storeName={storeName}
              logoUrl={logoUrl}
              normalPct={info.maxDiscount}
              claiming={claiming}
              flying={flying}
              justClaimed={claimState === 'just_claimed'}
              error={error}
              onClaim={handleClaim}
              t={t}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slots full — slot grid directly */}
      {claimState === 'slots_full' && info.slots && (
        <CouponSlotGrid
          slots={info.slots}
          occupiedSlots={localOccupied}
          storeName={storeName}
          logoUrl={logoUrl}
          normalPct={info.maxDiscount}
          claiming={false}
          flying={false}
          justClaimed={false}
          error=""
          onClaim={() => {}}
          t={t}
        />
      )}
    </div>
  )
}

// ─── Share Link Card ──────────────────────────────────────

function ShareLinkCard({ slug, userId, isCustomer }: { slug: string; userId: string | null; isCustomer: boolean }) {
  const { t } = useLang()
  const [copied, setCopied] = useState(false)

  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/${slug}?ref=${userId}`
    : `https://jio.zone/${slug}?ref=${userId}`

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ url: shareUrl }).catch(() => {})
    } else {
      handleCopy()
    }
  }

  // Not logged in
  if (!userId) {
    const callbackUrl = encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : `/${slug}`)
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-4 mb-3">
        <div className="flex items-start gap-3 mb-3">
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
            <LogIn className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-sm text-gray-500 leading-relaxed pt-1">{t.shareLoginPrompt}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/user/login?callbackUrl=${callbackUrl}`}
            className="flex-1 text-center py-2 rounded-xl bg-jio-blue text-white text-sm font-medium active:scale-95 transition-transform">
            {t.shareLoginBtn}
          </Link>
          <Link href={`/user/register?callbackUrl=${callbackUrl}`}
            className="flex-1 text-center py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-medium active:scale-95 transition-transform">
            {t.shareRegisterBtn}
          </Link>
        </div>
      </div>
    )
  }

  // Logged in but not yet a customer
  if (!isCustomer) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-4 mb-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
            <Lock className="w-4 h-4 text-gray-400" />
          </div>
          <p className="text-sm text-gray-400 leading-relaxed pt-1">{t.shareLocked}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-jio-blue/20 p-4 mb-3">
      <p className="text-xs font-semibold text-jio-blue uppercase tracking-wide mb-1">{t.shareTitle}</p>
      <p className="text-xs text-gray-500 mb-3">{t.shareDesc}</p>
      <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 mb-3 border border-gray-100">
        <span className="text-xs text-gray-600 truncate flex-1 font-mono">{shareUrl}</span>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-jio-blue text-white text-sm font-medium flex-1 justify-center active:scale-95 transition-transform"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? t.shareCopied : t.shareCopy}
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-medium flex-1 justify-center active:scale-95 transition-transform"
        >
          <Share2 className="w-4 h-4" />
          {t.shareBtn}
        </button>
      </div>
    </div>
  )
}

// ─── Owner banner ─────────────────────────────────────────

function OwnerBanner() {
  return (
    <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50
      flex items-center gap-3 bg-gray-900 text-white text-xs font-medium
      px-4 py-2.5 rounded-full shadow-lg border border-gray-700 whitespace-nowrap">
      <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse flex-shrink-0" />
      You're viewing your store page
      <Link href="/merchant/dashboard/settings"
        className="ml-1 text-teal-400 underline underline-offset-2">
        Edit →
      </Link>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────

export default function StorePageClient({ merchant, isOwner, userId, isCustomer, claimInfo }: Props) {
  const { lang } = useLang()

  // Resolve store name by lang
  const resolvedName =
    (lang === 'zh' && merchant.storeNameZh) ? merchant.storeNameZh :
    (lang === 'ms' && merchant.storeNameMs) ? merchant.storeNameMs :
    merchant.storeName

  // Resolve description by lang
  const resolvedDesc =
    (lang === 'zh' && merchant.descriptionZh) ? merchant.descriptionZh :
    (lang === 'ms' && merchant.descriptionMs) ? merchant.descriptionMs :
    merchant.descriptionEn

  const waNumber = merchant.whatsappNumber ?? merchant.contactNumber
  const waLink   = `https://wa.me/${waNumber.replace(/\D/g, '')}`

  const handleShare = async () => {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title: merchant.storeName, url }).catch(() => {})
    } else {
      await navigator.clipboard.writeText(url).catch(() => {})
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Banner */}
      <div className="relative w-full h-48 sm:h-64 bg-gradient-to-br from-gray-200 to-gray-300 overflow-hidden">
        {merchant.bannerUrl ? (
          <Image src={merchant.bannerUrl} alt={merchant.storeName}
            fill className="object-cover" priority />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-gray-400 text-sm">No banner</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
      </div>

      <div className="max-w-lg mx-auto px-4 -mt-8 pb-24 relative">

        {/* Claim card — shown when ?ref= is present */}
        {claimInfo && (
          <ClaimCard
            info={claimInfo}
            merchantId={merchant.id}
            slug={merchant.slug}
            storeName={merchant.storeName}
            logoUrl={merchant.logoUrl}
          />
        )}

        {/* Identity */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-3">
          <div className="flex items-start gap-3">
            <div className="w-16 h-16 flex-shrink-0 rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-sm">
              {merchant.logoUrl ? (
                <Image src={merchant.logoUrl} alt={merchant.storeName}
                  width={64} height={64} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-gray-300">
                  {merchant.storeName.charAt(0)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-gray-900 leading-tight truncate">
                {resolvedName}
              </h1>
              <p className="text-xs text-gray-400 mb-2">
                {merchant.category}{merchant.subCategory ? ` · ${merchant.subCategory}` : ''}
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                <HalalBadge status={merchant.halalStatus} />
              </div>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-3 space-y-3">
          <div className="flex gap-2.5">
            <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-gray-700 leading-snug">{merchant.address}</p>
              {(merchant.city || merchant.state) && (
                <p className="text-xs text-gray-400 mt-0.5">
                  {[merchant.city, merchant.state].filter(Boolean).join(', ')}
                </p>
              )}
            </div>
          </div>
          {merchant.businessHours && (
            <div className="flex gap-2.5">
              <Clock className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
                {merchant.businessHours}
              </p>
            </div>
          )}
          <div className="flex gap-2.5">
            <Phone className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-gray-700">{merchant.contactNumber}</p>
          </div>
        </div>

        {/* Description */}
        {resolvedDesc && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-3">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">About</p>
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{resolvedDesc}</p>
          </div>
        )}

        {/* Gallery */}
        {merchant.galleryUrls.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-3">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Photos</p>
            <div className="grid grid-cols-3 gap-1.5">
              {merchant.galleryUrls.slice(0, 6).map((url, i) => (
                <div key={i} className="aspect-square rounded-lg overflow-hidden bg-gray-100">
                  <Image src={url} alt={`Photo ${i + 1}`}
                    width={120} height={120} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Share link — only shown when NOT a claim-link visit */}
        {!claimInfo && (
          <ShareLinkCard slug={merchant.slug} userId={userId} isCustomer={isCustomer} />
        )}

        {/* Placeholder sections — Phase 2/3 */}
        <div className="space-y-2 mb-6">
          <PlaceholderSection icon={<span>🍽️</span>} label="Menu & Products" />
          <PlaceholderSection icon={<span>⭐</span>} label="Reviews" />
          <PlaceholderSection icon={<span>💬</span>} label="Customer Wall" />
        </div>

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <a href={waLink} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 py-3 rounded-xl
              bg-[#25D366] text-white text-sm font-semibold shadow-sm active:scale-95 transition-transform">
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>
          <button onClick={handleShare}
            className="flex items-center justify-center gap-2 py-3 rounded-xl
              bg-white border border-gray-200 text-gray-700 text-sm font-semibold shadow-sm active:scale-95 transition-transform">
            <Share2 className="w-4 h-4" />
            Share
          </button>
        </div>

        {/* NFC Check-in — Phase 2 */}
        <div className="flex items-center justify-center gap-2 py-3 rounded-xl
          border border-dashed border-gray-300 text-gray-400 text-sm">
          <QrCode className="w-4 h-4" />
          <span>Check-in via NFC</span>
        </div>

      </div>

      {/* Powered by footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100
        flex items-center justify-center py-2 z-40">
        <Link href="/" className="text-[11px] text-gray-400 hover:text-gray-600 transition-colors">
          Powered by <span className="font-semibold text-gray-600">jio.zone</span>
        </Link>
      </div>

      {/* Owner banner */}
      {isOwner && <OwnerBanner />}

    </div>
  )
}
