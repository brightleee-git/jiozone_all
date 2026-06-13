'use client'
import Link from 'next/link'
import { useLang } from '@/lib/i18n/useLang'
import { HALAL_LABELS } from '@/types'
import { formatPrice } from '@/lib/countryConfig'

interface Props {
  merchant: {
    storeName:     string
    status:        string
    halalStatus:   string
    address:       string
    contactNumber: string
    descriptionEn: string | null
    creditBalance: number
    currency:      'MYR' | 'SGD'
    logoUrl:       string | null
  }
}

export default function OverviewClient({ merchant }: Props) {
  const { t } = useLang()

  const statusBadge = {
    PENDING:   { label: t.pendingReview, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    ACTIVE:    { label: t.active,        cls: 'bg-green-50 text-green-700 border-green-200' },
    SUSPENDED: { label: t.suspended,     cls: 'bg-red-50 text-red-700 border-red-200'       },
  }[merchant.status] ?? { label: merchant.status, cls: 'bg-gray-100 text-gray-600 border-gray-200' }

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.overview}</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <div className="card p-4">
          <p className="text-xs text-gray-500 mb-1">{t.creditBalance}</p>
          <p className="text-2xl font-semibold text-gray-900">
            {formatPrice(merchant.creditBalance, merchant.currency)}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-500 mb-1">{t.totalScans}</p>
          <p className="text-2xl font-semibold text-gray-900">0</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-gray-500 mb-1">{t.totalReferrals}</p>
          <p className="text-2xl font-semibold text-gray-900">0</p>
        </div>
      </div>

      {/* Store info card */}
      <div className="card p-5">
        <div className="flex items-start gap-4">
          {merchant.logoUrl ? (
            <img
              src={merchant.logoUrl}
              alt=""
              className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-jio-blue flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-2xl">
                {merchant.storeName[0]}
              </span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h2 className="text-base font-semibold text-gray-900">
                {merchant.storeName}
              </h2>
              <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${statusBadge.cls}`}>
                {statusBadge.label}
              </span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                merchant.halalStatus === 'HALAL_MALAY_OWNER'     ? 'bg-green-50 text-green-700 border-green-200' :
                merchant.halalStatus === 'HALAL_NON_MALAY_OWNER' ? 'bg-teal-50 text-teal-700 border-teal-200'   :
                'bg-gray-100 text-gray-600 border-gray-200'
              }`}>
                {HALAL_LABELS[merchant.halalStatus as keyof typeof HALAL_LABELS]?.en ?? merchant.halalStatus}
              </span>
            </div>
            <p className="text-sm text-gray-500 mb-1">{merchant.address}</p>
            <p className="text-sm text-gray-500">{merchant.contactNumber}</p>
          </div>
          <Link
            href="/merchant/dashboard/settings"
            className="text-xs text-jio-blue font-medium hover:underline flex-shrink-0"
          >
            Edit →
          </Link>
        </div>
        {merchant.descriptionEn && (
          <p className="text-sm text-gray-600 mt-4 pt-4 border-t border-gray-100">
            {merchant.descriptionEn}
          </p>
        )}
      </div>
    </div>
  )
}
