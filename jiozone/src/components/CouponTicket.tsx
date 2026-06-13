'use client'
// src/components/CouponTicket.tsx
// Reusable coupon card component.
// Used in: My Coupons page, store claim success state (future).

import { useState }        from 'react'
import Link                from 'next/link'
import { Ticket, Loader2 } from 'lucide-react'
import { useLang }         from '@/lib/i18n/useLang'

// ─── Shared type ─────────────────────────────────────────────────────────────

export interface CouponTicketData {
  id:                string
  discountPct:       number
  status:            'ACTIVE' | 'USED' | 'EXPIRED' | 'TRANSFERRED'
  expiresAt:         string
  usedAt:            string | null
  slotDisabledUntil: string | null
  sharerName:        string | null
  merchant: {
    storeName:   string
    storeNameZh: string | null
    storeNameMs: string | null
    slug:        string
    city?:       string | null   // available but not displayed
    logoUrl:     string | null
  }
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface Props {
  c:             CouponTicketData
  cancelEnabled: boolean
  onCancelled:   (id: string) => void
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-MY', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

// ─── Component ───────────────────────────────────────────────────────────────

export function CouponTicket({ c, cancelEnabled, onCancelled }: Props) {
  const { t, lang } = useLang()
  const now = new Date()

  const [confirming,  setConfirming]  = useState(false)
  const [cancelling,  setCancelling]  = useState(false)
  const [cancelError, setCancelError] = useState('')

  const storeName =
    (lang === 'zh' && c.merchant.storeNameZh) ? c.merchant.storeNameZh :
    (lang === 'ms' && c.merchant.storeNameMs) ? c.merchant.storeNameMs :
    c.merchant.storeName

  const isSlotBlocked =
    c.status === 'EXPIRED' &&
    !!c.slotDisabledUntil &&
    new Date(c.slotDisabledUntil) > now

  const handleCancel = async () => {
    setCancelling(true)
    setCancelError('')
    try {
      const res = await fetch(`/api/user/coupon/${c.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setCancelError(data.error ?? t.cancelCouponError)
        setConfirming(false)
        return
      }
      onCancelled(c.id)
    } catch {
      setCancelError(t.cancelCouponError)
      setConfirming(false)
    } finally {
      setCancelling(false)
    }
  }

  // ── Status badge config ──
  const isActive  = c.status === 'ACTIVE'
  const isUsed    = c.status === 'USED' || c.status === 'TRANSFERRED'
  const isExpired = c.status === 'EXPIRED'

  const statusCfg = {
    ACTIVE:      { cls: 'bg-green-100 text-green-700',  label: t.myCouponsActive  },
    USED:        { cls: 'bg-gray-100  text-gray-400',   label: t.myCouponsUsed    },
    EXPIRED:     { cls: 'bg-red-50    text-red-400',    label: t.myCouponsExpired },
    TRANSFERRED: { cls: 'bg-purple-50 text-purple-500', label: 'Transferred'       },
  }[c.status] ?? { cls: 'bg-gray-100 text-gray-400', label: c.status }

  // Discount color: vivid blue when active, muted when not
  const discountColor = isActive ? 'text-jio-blue' : 'text-gray-400'

  const showCancelBtn = cancelEnabled && isActive

  return (
    <div className={`card overflow-hidden transition-opacity duration-300 ${isUsed ? 'opacity-55' : ''}`}>

      {/* ── Merchant section (tap → store page) ─────────────────────────── */}
      <Link href={`/${c.merchant.slug}`} className="block active:scale-[0.99] transition-transform">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3.5">

          {/* Logo */}
          <div className="w-12 h-12 rounded-xl flex-shrink-0 overflow-hidden bg-gray-100 border border-gray-100">
            {c.merchant.logoUrl ? (
              <img src={c.merchant.logoUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-base font-bold text-gray-300">
                  {c.merchant.storeName[0]}
                </span>
              </div>
            )}
          </div>

          {/* Name + status badge */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate mb-1">{storeName}</p>
            <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusCfg.cls}`}>
              {statusCfg.label}
            </span>
          </div>
        </div>

        {/* ── Perforated divider ─────────────────────────────────────────── */}
        <div className="px-4">
          <div className="border-t-[1.5px] border-dashed border-gray-200" />
        </div>

        {/* ── Coupon value row ────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-4 py-3.5 gap-3">

          {/* Big discount % */}
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
              isActive ? 'bg-jio-blue/10' : 'bg-gray-100'
            }`}>
              <Ticket className={`w-4 h-4 ${isActive ? 'text-jio-blue' : 'text-gray-400'}`} />
            </div>
            <div className="flex items-baseline gap-0.5">
              <span className={`text-3xl font-black leading-none ${discountColor}`}>
                {c.discountPct}
              </span>
              <span className={`text-sm font-bold leading-none ml-0.5 ${discountColor}`}>
                % off
              </span>
            </div>
          </div>

          {/* Expiry / used date / sharer */}
          <div className="text-right space-y-0.5">
            {isActive && (
              <p className="text-[11px] text-gray-400 leading-snug">
                {t.myCouponsExpiresOn(fmtDate(c.expiresAt))}
              </p>
            )}
            {isUsed && c.usedAt && (
              <p className="text-[11px] text-gray-400 leading-snug">
                {t.myCouponsUsedOn(fmtDate(c.usedAt))}
              </p>
            )}
            {isExpired && !isSlotBlocked && (
              <p className="text-[11px] text-gray-400 leading-snug">
                {t.myCouponsExpiresOn(fmtDate(c.expiresAt))}
              </p>
            )}
            {isSlotBlocked && c.slotDisabledUntil && (
              <p className="text-[11px] text-amber-600 font-medium leading-snug">
                {t.myCouponsBlockedUntil(fmtDate(c.slotDisabledUntil))}
              </p>
            )}
            {c.sharerName && (
              <p className="text-[11px] text-gray-400 leading-snug">
                {t.myCouponsSharedBy(c.sharerName)}
              </p>
            )}
          </div>
        </div>
      </Link>

      {/* ── Cancel section ───────────────────────────────────────────────── */}
      {showCancelBtn && (
        <div className="border-t border-gray-100 px-4 py-2.5">
          {!confirming ? (
            <div className="flex items-center justify-between min-h-[24px]">
              {cancelError && (
                <p className="text-[11px] text-red-500">{cancelError}</p>
              )}
              <button
                onClick={() => { setConfirming(true); setCancelError('') }}
                className="ml-auto text-[11px] text-gray-400 hover:text-red-500 transition-colors"
              >
                {t.cancelCoupon}
              </button>
            </div>
          ) : (
            <div className="bg-red-50 rounded-xl px-3 py-2.5">
              <p className="text-xs text-red-700 font-medium mb-2">{t.cancelCouponConfirm}</p>
              <div className="flex gap-2">
                <button
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-red-500 text-white text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60"
                >
                  {cancelling && <Loader2 className="w-3 h-3 animate-spin" />}
                  {t.cancelCouponYes}
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={cancelling}
                  className="flex-1 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-600 text-xs font-semibold active:scale-95 transition-transform disabled:opacity-60"
                >
                  {t.cancelCouponNo}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
