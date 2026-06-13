'use client'
// src/app/user/dashboard/vip/UserVipClient.tsx

import Link              from 'next/link'
import { Crown, Store, Check, Lock, MapPin, Ticket, Share2 } from 'lucide-react'
import { useLang }        from '@/lib/i18n/useLang'
import type { UserTierConfig } from '@/lib/userTiers'

export type VipTierData = {
  id:                 string
  tierLevel:          number
  tierName:           string
  tierNameZh:         string | null
  tierNameMs:         string | null
  minSpent:           number
  minVisits:          number
  couponDiscountPct:  number
  monthlyCouponQuota: number
}

export type MerchantVipData = {
  merchantId:  string
  slug:        string
  storeName:   string
  storeNameZh: string | null
  storeNameMs: string | null
  city:        string | null
  logoUrl:     string | null
  totalSpent:  number
  visitCount:  number
  qualifiedLevel: number
  nextTier:    VipTierData | null
  tiers:       VipTierData[]
}

export type PortalTierData = {
  currentTier: string
  totalSpent:  number
  couponSlots: number
  tiers:       UserTierConfig[]
}

interface Props {
  merchants: MerchantVipData[]
  portalTier: PortalTierData
}

const PORTAL_TIER_BADGE: Record<string, string> = {
  STARTER:  'bg-gray-100 text-gray-500 border-gray-200',
  BRONZE:   'bg-amber-50 text-amber-600 border-amber-100',
  SILVER:   'bg-slate-100 text-slate-600 border-slate-200',
  GOLD:     'bg-yellow-50 text-yellow-600 border-yellow-100',
  PLATINUM: 'bg-purple-50 text-purple-600 border-purple-100',
}

function PortalTierCard({ portalTier }: { portalTier: PortalTierData }) {
  const { t } = useLang()
  const { currentTier, totalSpent, couponSlots, tiers } = portalTier

  const currentIdx = tiers.findIndex(ti => ti.tier === currentTier)
  const nextTier   = tiers[currentIdx + 1] ?? null

  let progressPct = 100
  if (nextTier && nextTier.minSpent > 0) {
    progressPct = Math.min(100, Math.round((totalSpent / nextTier.minSpent) * 100))
  }
  const spendGap = nextTier ? Math.max(0, nextTier.minSpent - totalSpent) : 0

  return (
    <div className="card p-4 mb-3">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-gray-400 mb-0.5">{t.vipTotalSpent}</p>
          <p className="text-xl font-bold text-gray-900">RM {totalSpent.toFixed(2)}</p>
        </div>
        <span className={`text-[10px] px-2.5 py-1 rounded-full border font-semibold flex items-center gap-1 ${
          PORTAL_TIER_BADGE[currentTier] ?? PORTAL_TIER_BADGE.STARTER
        }`}>
          <Crown className="w-3 h-3" />
          {currentTier}
        </span>
      </div>

      {/* Progress to next portal tier */}
      {nextTier && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-medium text-gray-600">{t.vipProgressToNext(nextTier.tier)}</p>
            <p className="text-xs text-gray-400">{progressPct}%</p>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1.5">
            <div className="h-full bg-jio-blue rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          {spendGap > 0 && (
            <p className="text-[11px] text-gray-400">{t.vipSpendToGo(spendGap.toFixed(2))}</p>
          )}
        </div>
      )}

      {/* Tier table */}
      <div className="space-y-1.5">
        {tiers.map(ti => {
          const isCurrent = ti.tier === currentTier
          return (
            <div
              key={ti.tier}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs ${
                isCurrent
                  ? `${PORTAL_TIER_BADGE[ti.tier] ?? PORTAL_TIER_BADGE.STARTER} border-2`
                  : 'bg-gray-50 border-gray-100 text-gray-500'
              }`}
            >
              <span className={`font-semibold w-16 flex-shrink-0 ${isCurrent ? '' : 'text-gray-600'}`}>{ti.tier}</span>
              <span className="flex-1 text-[11px]">
                {t.minSpend} RM {ti.minSpent}
              </span>
              <span className="flex items-center gap-1 text-[11px] flex-shrink-0">
                <Ticket className="w-3 h-3" /> {ti.slotCount}
              </span>
              <span className="flex items-center gap-1 text-[11px] flex-shrink-0">
                <Share2 className="w-3 h-3" /> {ti.shareClaimLimit}
              </span>
            </div>
          )
        })}
      </div>
      <p className="text-[11px] text-gray-400 mt-2">{t.vipPortalLegend(couponSlots)}</p>
    </div>
  )
}

function MerchantCard({ m }: { m: MerchantVipData }) {
  const { t, lang } = useLang()

  const resolvedName =
    (lang === 'zh' && m.storeNameZh) ? m.storeNameZh :
    (lang === 'ms' && m.storeNameMs) ? m.storeNameMs :
    m.storeName

  const currentTier = m.tiers.find(vt => vt.tierLevel === m.qualifiedLevel) ?? null

  const tierName = (vt: VipTierData) =>
    (lang === 'zh' && vt.tierNameZh) ? vt.tierNameZh :
    (lang === 'ms' && vt.tierNameMs) ? vt.tierNameMs :
    vt.tierName

  // Progress toward next tier (spend-based)
  let progressPct = 100
  if (m.nextTier && m.nextTier.minSpent > 0) {
    progressPct = Math.min(100, Math.round((m.totalSpent / m.nextTier.minSpent) * 100))
  }
  const spendGap  = m.nextTier ? Math.max(0, m.nextTier.minSpent - m.totalSpent) : 0
  const visitsGap = m.nextTier ? Math.max(0, m.nextTier.minVisits - m.visitCount) : 0

  return (
    <div className="card p-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        {m.logoUrl ? (
          <img src={m.logoUrl} alt="" className="w-11 h-11 rounded-xl object-cover flex-shrink-0" />
        ) : (
          <div className="w-11 h-11 rounded-xl bg-jio-blue flex items-center justify-center flex-shrink-0">
            <Store className="w-5 h-5 text-white" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <Link href={`/${m.slug}`} className="text-sm font-semibold text-gray-900 truncate hover:underline">
            {resolvedName}
          </Link>
          {m.city && (
            <p className="text-xs text-gray-400 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {m.city}
            </p>
          )}
        </div>
        <span className={`text-[10px] px-2 py-1 rounded-full border font-medium flex items-center gap-1 flex-shrink-0 ${
          currentTier
            ? 'bg-purple-50 text-purple-600 border-purple-100'
            : 'bg-gray-50 text-gray-400 border-gray-200'
        }`}>
          <Crown className="w-3 h-3" />
          {currentTier ? tierName(currentTier) : t.nonVip}
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <div className="bg-gray-50 rounded-xl px-3 py-2.5">
          <p className="text-[11px] text-gray-400 mb-0.5">{t.vipTotalSpent}</p>
          <p className="text-base font-bold text-gray-900">RM {m.totalSpent.toFixed(2)}</p>
        </div>
        <div className="bg-gray-50 rounded-xl px-3 py-2.5">
          <p className="text-[11px] text-gray-400 mb-0.5">{t.vipVisitsLabel}</p>
          <p className="text-base font-bold text-gray-900">{m.visitCount}</p>
        </div>
      </div>

      {/* Progress to next tier */}
      {m.nextTier ? (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-medium text-gray-600">{t.vipProgressToNext(tierName(m.nextTier))}</p>
            <p className="text-xs text-gray-400">{progressPct}%</p>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-1.5">
            <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="space-y-0.5">
            {spendGap > 0 && (
              <p className="text-[11px] text-gray-400">{t.vipSpendToGo(spendGap.toFixed(2))}</p>
            )}
            {visitsGap > 0 && (
              <p className="text-[11px] text-gray-400">{t.vipVisitsToGo(visitsGap)}</p>
            )}
          </div>
        </div>
      ) : m.tiers.length > 0 && (
        <div className="flex items-center gap-1.5 mb-4 text-emerald-600">
          <Check className="w-3.5 h-3.5" />
          <p className="text-xs font-medium">{t.vipMaxTier}</p>
        </div>
      )}

      {/* Tier ladder */}
      {m.tiers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {m.tiers.map(vt => {
            const unlocked = m.qualifiedLevel >= vt.tierLevel
            return (
              <div
                key={vt.id}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium ${
                  unlocked
                    ? 'bg-purple-50 border-purple-100 text-purple-600'
                    : 'bg-gray-50 border-gray-100 text-gray-400'
                }`}
                title={`${t.vipPerkDiscount(vt.couponDiscountPct)} · ${t.vipPerkQuota(vt.monthlyCouponQuota)}`}
              >
                {unlocked ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {tierName(vt)}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function UserVipClient({ merchants, portalTier }: Props) {
  const { t } = useLang()

  return (
    <div className="max-w-xl">
      <h1 className="text-lg font-semibold text-gray-900 mb-1">{t.userNavVip}</h1>
      <p className="text-sm text-gray-500 mb-4">{t.vipPageSub}</p>

      <PortalTierCard portalTier={portalTier} />

      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 mt-5">{t.vipMerchantSection}</p>

      {merchants.length === 0 ? (
        <div className="card p-10 flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center">
            <Crown className="w-6 h-6 text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-500">{t.vipEmpty}</p>
          <p className="text-xs text-gray-400 max-w-xs">{t.vipEmptySub}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {merchants.map(m => (
            <MerchantCard key={m.merchantId} m={m} />
          ))}
        </div>
      )}
    </div>
  )
}
