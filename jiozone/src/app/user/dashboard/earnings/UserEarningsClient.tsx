'use client'
// src/app/user/dashboard/earnings/UserEarningsClient.tsx
import { Wallet, Clock, Store, TrendingUp } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

interface EarningItem {
  id:          string
  amount:      number
  description: string | null
  createdAt:   string
  isPending:   boolean
  availableAt: string
  storeName:   string | null
  logoUrl:     string | null
}

interface Props {
  rewardsWallet: number
  earnings:      EarningItem[]
  availableAmt:  number
  pendingAmt:    number
}

export default function UserEarningsClient({
  rewardsWallet, earnings, availableAmt, pendingAmt,
}: Props) {
  const { t, lang } = useLang()

  const locale     = lang === 'zh' ? 'zh-MY' : lang === 'ms' ? 'ms-MY' : 'en-MY'
  const totalEarned = availableAmt + pendingAmt

  return (
    <div className="max-w-xl space-y-5">

      <div>
        <h1 className="text-lg font-semibold text-gray-900">{t.userNavEarnings}</h1>
        <p className="text-sm text-gray-500">{t.earningsSub}</p>
      </div>

      {/* ── Wallet card ── */}
      <div className="bg-gradient-to-br from-jio-blue to-blue-700 rounded-2xl p-5 text-white">
        <div className="flex items-center gap-2 mb-3">
          <TrendingUp className="w-4 h-4 opacity-70" />
          <span className="text-sm font-medium opacity-80">{t.earningsTotalEarned}</span>
        </div>
        <p className="text-4xl font-bold mb-5">RM {totalEarned.toFixed(2)}</p>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white/15 rounded-xl px-4 py-3">
            <p className="text-[11px] font-semibold opacity-70 mb-1 uppercase tracking-wide">{t.earningsAvailable}</p>
            <p className="text-2xl font-bold">RM {availableAmt.toFixed(2)}</p>
          </div>
          <div className="bg-white/10 rounded-xl px-4 py-3">
            <div className="flex items-center gap-1 mb-1">
              <Clock className="w-3 h-3 opacity-60" />
              <p className="text-[11px] font-semibold opacity-70 uppercase tracking-wide">{t.earningsPending}</p>
            </div>
            <p className="text-2xl font-bold">RM {pendingAmt.toFixed(2)}</p>
          </div>
        </div>
      </div>

      {/* ── Pending hint ── */}
      {pendingAmt > 0 && (
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
          <Clock className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-700">{t.earningsPendingHint}</p>
        </div>
      )}

      {/* ── History ── */}
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{t.earningsHistory}</p>

        {earnings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
            <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Wallet className="w-7 h-7 text-gray-300" />
            </div>
            <p className="text-sm font-semibold text-gray-500">{t.earningsEmpty}</p>
            <p className="text-xs text-gray-400 mt-1">{t.earningsEmptySub}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {earnings.map(e => {
              const availDate = new Date(e.availableAt).toLocaleDateString(locale, {
                day: 'numeric', month: 'short',
              })
              return (
                <div key={e.id} className="bg-white rounded-xl border border-gray-100 px-4 py-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {e.logoUrl
                      ? <img src={e.logoUrl} alt="" className="w-full h-full object-cover" />
                      : <Store className="w-4 h-4 text-gray-400" />
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{e.storeName ?? '—'}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(e.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}
                      {e.isPending && (
                        <span className="ml-2 text-amber-500 font-medium">{t.earningsAvailableOn(availDate)}</span>
                      )}
                    </p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className={`text-base font-bold ${e.isPending ? 'text-gray-400' : 'text-emerald-600'}`}>
                      +RM {e.amount.toFixed(2)}
                    </p>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      e.isPending
                        ? 'bg-amber-50 text-amber-600'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {e.isPending ? t.earningsPending : t.earningsAvailable}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
