'use client'
// src/app/user/dashboard/purchases/UserPurchasesClient.tsx
import { useEffect, useState } from 'react'
import { Receipt, Store, Tag, CheckCircle2 } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

interface Purchase {
  id:             string
  confirmedAt:    string
  originalAmount: number
  discountPct:    number
  discountAmt:    number
  finalAmount:    number
  scanType:       string
  scenarioType:   string | null
  merchant: {
    id:        string
    storeName: string
    logoUrl:   string | null
  }
}

const SCENARIO_CHIP: Record<string, string> = {
  PEAK:   'bg-red-50 text-red-500',
  NORMAL: 'bg-blue-50 text-blue-500',
  QUIET:  'bg-cyan-50 text-cyan-600',
}

export default function UserPurchasesClient() {
  const { t, lang } = useLang()
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading,   setLoading]   = useState(true)

  useEffect(() => {
    fetch('/api/user/purchases')
      .then(r => r.json())
      .then(d => { if (d.purchases) setPurchases(d.purchases) })
      .finally(() => setLoading(false))
  }, [])

  const locale = lang === 'zh' ? 'zh-MY' : lang === 'ms' ? 'ms-MY' : 'en-MY'

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-gray-900">{t.userNavPurchases}</h1>
        <p className="text-sm text-gray-500">{t.purchasesSub}</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-gray-100 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 bg-gray-100 rounded w-1/2" />
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                </div>
                <div className="h-5 bg-gray-100 rounded w-16" />
              </div>
            </div>
          ))}
        </div>
      ) : purchases.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
          <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Receipt className="w-7 h-7 text-gray-300" />
          </div>
          <p className="text-sm font-semibold text-gray-500">{t.purchasesEmpty}</p>
          <p className="text-xs text-gray-400 mt-1">{t.purchasesEmptySub}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {purchases.map(p => (
            <div key={p.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
              <div className="flex items-center gap-3">
                {/* Merchant logo / initial */}
                <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {p.merchant.logoUrl ? (
                    <img src={p.merchant.logoUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Store className="w-5 h-5 text-gray-400" />
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{p.merchant.storeName}</p>
                  <p className="text-xs text-gray-400">
                    {new Date(p.confirmedAt).toLocaleString(locale, {
                      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                </div>

                {/* Amount */}
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-gray-900">RM {p.finalAmount.toFixed(2)}</p>
                  {p.discountAmt > 0 && (
                    <p className="text-xs text-emerald-600">−RM {p.discountAmt.toFixed(2)}</p>
                  )}
                </div>
              </div>

              {/* Badges */}
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  p.scanType === 'COUPON'
                    ? 'bg-blue-50 text-blue-600'
                    : 'bg-gray-100 text-gray-500'
                }`}>
                  {p.scanType === 'COUPON'
                    ? <><Tag className="w-2.5 h-2.5" /> {t.scanCouponType}</>
                    : <><CheckCircle2 className="w-2.5 h-2.5" /> {t.scanCheckinType}</>
                  }
                </span>
                {p.discountPct > 0 && (
                  <span className="text-[10px] text-gray-400">{p.discountPct}% off</span>
                )}
                {p.scenarioType && (
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${SCENARIO_CHIP[p.scenarioType] ?? 'bg-gray-50 text-gray-400'}`}>
                    {p.scenarioType === 'PEAK'   ? t.scenarioPeak   :
                     p.scenarioType === 'NORMAL' ? t.scenarioNormal :
                                                   t.scenarioQuiet}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
