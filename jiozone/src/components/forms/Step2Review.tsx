'use client'
import { useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import { HALAL_LABELS } from '@/types'
import type { RegisterFormData } from '@/app/merchant/register/page'

interface Props {
  data:     RegisterFormData
  onSubmit: () => void
  onBack:   () => void
  loading:  boolean
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-start py-2.5 border-b border-gray-50 last:border-0 gap-4">
      <span className="text-sm text-gray-500 flex-shrink-0">{label}</span>
      <span className="text-sm font-medium text-gray-900 text-right">{value}</span>
    </div>
  )
}

export default function Step2Review({ data, onSubmit, onBack, loading }: Props) {
  const { t }      = useLang()
  const [agreed, setAgreed] = useState(false)
  const { step1 }  = data

  const halalLabel = step1?.halalStatus ? HALAL_LABELS[step1.halalStatus].en : '—'

  return (
    <div>
      <h1 className="text-lg font-semibold text-gray-900 mb-1">{t.step4Title}</h1>
      <p className="text-sm text-gray-500 mb-5">{t.step4Sub}</p>

      <div className="card p-4 space-y-0">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">{t.reviewBusiness}</p>
        <Row label="Store name"     value={step1?.storeName ?? '—'} />
        <Row label={t.email}        value={step1?.email ?? '—'} />
        <Row label={t.category}     value={step1?.category ? t.categories[step1.category] : '—'} />
        {step1?.subCategory && <Row label={t.subCategory} value={step1.subCategory} />}
        <Row label={t.contactNumber}value={step1?.contactNumber ?? '—'} />
        {step1?.whatsappNumber && <Row label={t.whatsapp} value={step1.whatsappNumber} />}
        <Row label={t.address}      value={step1?.address ?? '—'} />
        <Row label="State / City"   value={`${step1?.state ?? '—'} / ${step1?.city ?? '—'}`} />
        <Row label={t.halalStatus}  value={
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
            step1?.halalStatus === 'HALAL_MALAY_OWNER'     ? 'bg-green-50 text-green-700' :
            step1?.halalStatus === 'HALAL_NON_MALAY_OWNER' ? 'bg-teal-50 text-teal-700'  :
            'bg-gray-100 text-gray-600'
          }`}>{halalLabel}</span>
        } />
        <Row label="Payout"         value={
          step1?.payoutMethod === 'DUITNOW'
            ? `DuitNow${step1.duitnowId ? ` · ${step1.duitnowId}` : ''}`
            : `Bank Transfer${step1?.bankName ? ` · ${step1.bankName}` : ''}`
        } />
      </div>

      <p className="text-xs text-gray-400 mt-4 p-3 bg-blue-50 border border-blue-100 rounded-lg">
        💡 After approval, you can upload your logo, banner, and fill in your store profile from the dashboard.
      </p>

      <label className="flex items-start gap-3 mt-4 p-3 bg-gray-50 rounded-lg cursor-pointer">
        <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}
          className="mt-0.5 accent-jio-blue w-4 h-4 flex-shrink-0" />
        <span className="text-xs text-gray-600 leading-relaxed">{t.agreeTerms}</span>
      </label>

      <div className="flex justify-between mt-6">
        <button type="button" onClick={onBack} className="btn-secondary">{t.back}</button>
        <button onClick={onSubmit} disabled={!agreed || loading}
          className="btn-primary flex items-center gap-2 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {loading ? t.submitting : t.submitBtn}
        </button>
      </div>
    </div>
  )
}
