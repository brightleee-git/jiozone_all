'use client'
// src/app/user/dashboard/coupons/UserCouponsClient.tsx

import { useState }                             from 'react'
import Link                                     from 'next/link'
import { Ticket, Info }                         from 'lucide-react'
import { useLang }                              from '@/lib/i18n/useLang'
import { CouponTicket, type CouponTicketData }  from '@/components/CouponTicket'
import { MerchantCouponCard }                   from '@/components/MerchantCouponCard'

// Re-export so page.tsx can keep using SerializedCoupon
export type SerializedCoupon = CouponTicketData & {
  createdAt: string   // page.tsx serialises this; not used in display
}

interface Props {
  couponSlots:    number
  usedSlots:      number
  coupons:        SerializedCoupon[]
  cancelEnabled:  boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-MY', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────

type Tab = 'ACTIVE' | 'USED' | 'EXPIRED'

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function UserCouponsClient({
  couponSlots,
  usedSlots: initUsedSlots,
  coupons:   initCoupons,
  cancelEnabled,
}: Props) {
  const { t, lang } = useLang()
  const [tab,       setTab]       = useState<Tab>('ACTIVE')
  const [coupons,   setCoupons]   = useState(initCoupons)
  const [usedSlots, setUsedSlots] = useState(initUsedSlots)

  const handleCancelled = (id: string) => {
    setCoupons(prev => prev.filter(c => c.id !== id))
    setUsedSlots(prev => Math.max(0, prev - 1))
  }

  const active  = coupons.filter(c => c.status === 'ACTIVE')
  const used    = coupons.filter(c => c.status === 'USED' || c.status === 'TRANSFERRED')
  const expired = coupons.filter(c => c.status === 'EXPIRED')

  // Expired coupons still holding a slot (penalty period)
  const now = new Date()
  const blockedExpired = expired.filter(
    c => c.slotDisabledUntil && new Date(c.slotDisabledUntil) > now,
  )
  const freeCount = Math.max(0, couponSlots - active.length - blockedExpired.length)

  const tabItems: { id: Tab; label: string; count: number }[] = [
    { id: 'ACTIVE',  label: t.myCouponsActive,  count: active.length  },
    { id: 'USED',    label: t.myCouponsUsed,    count: used.length    },
    { id: 'EXPIRED', label: t.myCouponsExpired, count: expired.length },
  ]

  const visible = tab === 'ACTIVE' ? active : tab === 'USED' ? used : expired

  return (
    <div className="max-w-xl">

      {/* Page title */}
      <h1 className="text-lg font-semibold text-gray-900 mb-4">{t.myCouponsTitle}</h1>

      {/* ── Slot grid overview ─────────────────────────────────────────────── */}
      <div className="card p-4 mb-5">
        <p className="text-xs font-semibold text-jio-blue mb-3">{t.claimMySlotsLabel}:</p>

        <div className="grid grid-cols-2 gap-2.5 mb-3">

          {/* Occupied: active coupons */}
          {active.map(c => {
            const name =
              (lang === 'zh' && c.merchant.storeNameZh) ? c.merchant.storeNameZh :
              (lang === 'ms' && c.merchant.storeNameMs) ? c.merchant.storeNameMs :
              c.merchant.storeName
            return (
              <Link
                key={c.id}
                href={`/${c.merchant.slug}`}
                className="rounded-xl border-2 border-jio-blue/30 bg-white shadow-sm overflow-hidden active:scale-[0.97] transition-transform"
              >
                <MerchantCouponCard
                  merchantName={name}
                  logoUrl={c.merchant.logoUrl}
                  discountPct={c.discountPct}
                  variant="slot"
                />
              </Link>
            )
          })}

          {/* Blocked: expired coupons still holding a slot */}
          {blockedExpired.map(c => (
            <div
              key={c.id}
              className="rounded-xl border-2 border-dashed border-amber-200 bg-amber-50/50 h-[72px] flex items-center justify-center px-2"
            >
              <p className="text-[10px] text-amber-500 font-medium text-center leading-snug">
                {t.myCouponsBlockedUntil(fmtDate(c.slotDisabledUntil!))}
              </p>
            </div>
          ))}

          {/* Free */}
          {Array.from({ length: freeCount }).map((_, i) => (
            <div
              key={`free-${i}`}
              className="rounded-xl border-2 border-dashed border-gray-200 h-[72px]"
            />
          ))}

        </div>

        {/* Slot penalty hint */}
        {blockedExpired.length > 0 && (
          <div className="flex items-start gap-1.5 mb-3">
            <Info className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-600">{t.myCouponsSlotHint}</p>
          </div>
        )}

        {/* CTA button */}
        {freeCount > 0 ? (
          <Link
            href="/"
            className="block text-center text-xs font-semibold text-jio-blue py-2.5 rounded-xl border border-jio-blue/25 bg-jio-blue/5 active:scale-[0.98] transition-transform"
          >
            {t.myCouponsSlotCta} →
          </Link>
        ) : (
          <Link
            href="/user/dashboard/vip"
            className="block text-center text-xs font-semibold text-purple-600 py-2.5 rounded-xl border border-purple-100 bg-purple-50 active:scale-[0.98] transition-transform"
          >
            {t.myCouponsUpgradeCta} →
          </Link>
        )}
      </div>

      {/* ── Tabs ────────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-4">
        {tabItems.map(({ id, label, count }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === id
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
            {count > 0 && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                tab === id ? 'bg-jio-blue/10 text-jio-blue' : 'bg-gray-200 text-gray-500'
              }`}>
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Coupon list ─────────────────────────────────────────────────────── */}
      {visible.length === 0 ? (
        <div className="card p-10 flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-2xl bg-gray-100 flex items-center justify-center">
            <Ticket className="w-6 h-6 text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-500">{t.myCouponsEmpty}</p>
          <p className="text-xs text-gray-400 max-w-xs">{t.myCouponsEmptySub}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map(c => (
            <CouponTicket
              key={c.id}
              c={c}
              cancelEnabled={cancelEnabled}
              onCancelled={handleCancelled}
            />
          ))}
        </div>
      )}

    </div>
  )
}
