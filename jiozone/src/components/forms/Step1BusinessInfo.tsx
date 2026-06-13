'use client'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useCallback, useEffect, useRef } from 'react'
import { Loader2, CheckCircle2, XCircle, MapPin, AlertTriangle } from 'lucide-react'
import { step1Schema, type Step1Data } from '@/lib/validations'
import { useLang } from '@/lib/i18n/useLang'
import { COUNTRY_CONFIG, getCities } from '@/lib/countryConfig'

interface Props {
  data?: Step1Data
  onNext: (data: Step1Data) => void
}

type EmailState   = 'idle' | 'checking' | 'available' | 'taken'
type AddressState = 'idle' | 'checking' | 'found' | 'not_found' | 'confirmed'

export default function Step1BusinessInfo({ data, onNext }: Props) {
  const { t } = useLang()
  const [emailState,   setEmailState]   = useState<EmailState>('idle')
  const [addressState, setAddressState] = useState<AddressState>('idle')
  const [formattedAddr,setFormattedAddr]= useState('')

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: data ?? { category: 'FNB', halalStatus: 'HALAL_MALAY_OWNER', country: 'MY', payoutMethod: 'DUITNOW' },
  })

  // If returning from step 2 with a saved email, re-check immediately
  useEffect(() => {
    if (data?.email) checkEmail(data.email)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const category     = watch('category') as 'FNB' | 'RETAIL'
  const halalStatus  = watch('halalStatus')
  const payoutMethod = watch('payoutMethod')

  const checkEmail = useCallback(async (email: string): Promise<EmailState> => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email)) { setEmailState('idle'); return 'idle' }
    setEmailState('checking')
    try {
      const res  = await fetch(`/api/merchants/check-email?email=${encodeURIComponent(email)}`)
      const json = await res.json()
      const state: EmailState = json.taken ? 'taken' : 'available'
      setEmailState(state)
      return state
    } catch { setEmailState('idle'); return 'idle' }
  }, [])

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const checkEmailDebounced = useCallback((email: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => checkEmail(email), 600)
  }, [checkEmail])

  const checkAddress = useCallback(async (address: string) => {
    if (!address || address.trim().length < 5) { setAddressState('idle'); return }
    setAddressState('checking')
    try {
      const res  = await fetch(`/api/geocode?address=${encodeURIComponent(address)}`)
      const json = await res.json()
      if (json.found) {
        setFormattedAddr(json.formatted)
        setAddressState('found')
        if (json.state) {
          const matchedState = COUNTRY_CONFIG['MY'].states.find(s =>
            s.label.toLowerCase().includes(json.state.toLowerCase()) ||
            json.state.toLowerCase().includes(s.label.toLowerCase())
          )
          if (matchedState) {
            setValue('state', matchedState.value)
            if (json.city) {
              const cities = getCities('MY', matchedState.value)
              const matchedCity = cities.find(c =>
                c.label.toLowerCase().includes(json.city.toLowerCase()) ||
                json.city.toLowerCase().includes(c.label.toLowerCase())
              )
              if (matchedCity) setValue('city', matchedCity.value)
            }
          }
        }
      } else {
        setAddressState('not_found')
      }
    } catch { setAddressState('idle') }
  }, [setValue])

  const HALAL_OPTS = [
    { value: 'HALAL_MALAY_OWNER',     label: t.halalMalay,    sub: t.halalMalaySub    },
    { value: 'HALAL_NON_MALAY_OWNER', label: t.halalNonMalay, sub: t.halalNonMalaySub },
    { value: 'NOT_HALAL',             label: t.notHalal,      sub: t.notHalalSub      },
  ]

  const canNext = emailState !== 'taken'
    && addressState !== 'checking' && addressState !== 'not_found'

  return (
    <form onSubmit={handleSubmit(d => {
      if (!canNext) return
      onNext(d)
    })}>
      <h1 className="text-lg font-semibold text-gray-900 mb-1">{t.step1Title}</h1>
      <p className="text-sm text-gray-500 mb-6">{t.step1Sub}</p>

      <div className="space-y-4">
        {/* Store name (EN only) */}
        <div>
          <label className="label">{t.storeNameEn} <span className="text-red-500">*</span></label>
          <input className="input" placeholder={t.storeNameEnPh} {...register('storeName')} />
          {errors.storeName && <p className="text-xs text-red-500 mt-1">{errors.storeName.message}</p>}
        </div>

        {/* Email + Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">{t.email} <span className="text-red-500">*</span></label>
            <div className="relative">
              <input
                className={`input pr-8 ${
                  emailState === 'taken'     ? 'border-red-400'   :
                  emailState === 'available' ? 'border-green-400' : ''
                }`}
                type="email" placeholder={t.emailPh}
                {...register('email')}
                onBlur={e => checkEmail(e.target.value)}
                onChange={e => { register('email').onChange(e); setEmailState('idle'); checkEmailDebounced(e.target.value) }}
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                {emailState === 'checking'  && <Loader2      className="w-4 h-4 text-gray-400 animate-spin" />}
                {emailState === 'available' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                {emailState === 'taken'     && <XCircle      className="w-4 h-4 text-red-400" />}
              </div>
            </div>
            {emailState === 'taken'     && <p className="text-xs text-red-500 mt-1">{t.errors.emailTaken}</p>}
            {emailState === 'available' && <p className="text-xs text-green-600 mt-1">{t.emailAvailable}</p>}
            {errors.email && emailState === 'idle' && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="label">{t.password} <span className="text-red-500">*</span></label>
            <input className="input" type="password" placeholder={t.passwordPh} {...register('password')} />
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>}
          </div>
        </div>

        {/* Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">{t.category} <span className="text-red-500">*</span></label>
            <select className="input" {...register('category')}>
              {(['FNB', 'RETAIL'] as const).map(c => (
                <option key={c} value={c}>{t.categories[c]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t.subCategory}</label>
            <select className="input" {...register('subCategory')}>
              <option value="">—</option>
              {t.subCategories[category]?.map((s: string) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Contact */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">{t.contactNumber} <span className="text-red-500">*</span></label>
            <input className="input" type="tel" placeholder={t.contactPh} {...register('contactNumber')} />
            {errors.contactNumber && <p className="text-xs text-red-500 mt-1">{errors.contactNumber.message}</p>}
          </div>
          <div>
            <label className="label">{t.whatsapp}</label>
            <input className="input" type="tel" placeholder={t.whatsappPh} {...register('whatsappNumber')} />
          </div>
        </div>

        {/* State + City */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label">{t.state} <span className="text-red-500">*</span></label>
            <select className="input" {...register('state')}
              onChange={e => { register('state').onChange(e); setValue('city', '') }}>
              <option value="">— Select state —</option>
              {COUNTRY_CONFIG['MY'].states.map(s => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            {errors.state && <p className="text-xs text-red-500 mt-1">{errors.state.message}</p>}
          </div>
          <div>
            <label className="label">{t.city} <span className="text-red-500">*</span></label>
            <select className="input" {...register('city')} disabled={!watch('state')}>
              <option value="">— Select city —</option>
              {getCities('MY', watch('state') ?? '').map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            {errors.city && <p className="text-xs text-red-500 mt-1">{errors.city.message}</p>}
          </div>
        </div>

        {/* Address */}
        <div>
          <label className="label">{t.address} <span className="text-red-500">*</span></label>
          <div className="relative">
            <input
              className={`input pr-8 ${
                addressState === 'found'     ? 'border-green-400' :
                addressState === 'not_found' ? 'border-amber-400' : ''
              }`}
              placeholder={t.addressPh}
              {...register('address')}
              onBlur={e => { setAddressState('idle'); checkAddress(e.target.value) }}
              onChange={e => { register('address').onChange(e); if (addressState !== 'idle') setAddressState('idle') }}
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
              {addressState === 'checking'  && <Loader2       className="w-4 h-4 text-gray-400 animate-spin" />}
              {addressState === 'found'     && <MapPin        className="w-4 h-4 text-green-500" />}
              {addressState === 'not_found' && <AlertTriangle className="w-4 h-4 text-amber-500" />}
              {addressState === 'confirmed' && <CheckCircle2  className="w-4 h-4 text-gray-400" />}
            </div>
          </div>
          {addressState === 'found' && (
            <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> {formattedAddr}
            </p>
          )}
          {addressState === 'not_found' && (
            <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-xs text-amber-700 font-medium mb-1">⚠️ {t.addressNotFound}</p>
              <p className="text-xs text-amber-600 mb-2">{t.addressConfirmHint}</p>
              <button type="button" onClick={() => setAddressState('confirmed')}
                className="text-xs font-medium text-amber-700 underline hover:no-underline">
                {t.addressConfirmBtn}
              </button>
            </div>
          )}
          {errors.address && addressState === 'idle' && <p className="text-xs text-red-500 mt-1">{errors.address.message}</p>}
        </div>

        {/* Halal */}
        <div>
          <label className="label">{t.halalStatus} <span className="text-red-500">*</span></label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {HALAL_OPTS.map(opt => (
              <button key={opt.value} type="button"
                onClick={() => setValue('halalStatus', opt.value as Step1Data['halalStatus'])}
                className={`text-left p-3 rounded-lg border transition-all ${
                  halalStatus === opt.value ? 'border-jio-blue bg-blue-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}>
                <p className="text-sm font-medium text-gray-900">{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.sub}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Payout method */}
        <div>
          <label className="label">Payout method <span className="text-red-500">*</span></label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { value: 'DUITNOW',      label: 'DuitNow',       sub: 'DuitNow ID / phone number' },
              { value: 'BANK_TRANSFER',label: 'Bank Transfer',  sub: 'Bank account number' },
            ].map(opt => (
              <button key={opt.value} type="button"
                onClick={() => setValue('payoutMethod', opt.value as Step1Data['payoutMethod'])}
                className={`text-left p-3 rounded-lg border transition-all ${
                  payoutMethod === opt.value ? 'border-jio-blue bg-blue-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}>
                <p className="text-sm font-medium text-gray-900">{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.sub}</p>
              </button>
            ))}
          </div>

          {/* DuitNow fields */}
          {payoutMethod === 'DUITNOW' && (
            <div className="mt-3">
              <label className="label">DuitNow ID</label>
              <input className="input" placeholder="Phone number or IC number" {...register('duitnowId')} />
            </div>
          )}

          {/* Bank transfer fields */}
          {payoutMethod === 'BANK_TRANSFER' && (
            <div className="mt-3 space-y-3">
              <div>
                <label className="label">Bank name</label>
                <input className="input" placeholder="e.g. Maybank, CIMB, Public Bank" {...register('bankName')} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Account number</label>
                  <input className="input" placeholder="Account number" {...register('bankAccountNo')} />
                </div>
                <div>
                  <label className="label">Account name</label>
                  <input className="input" placeholder="Name as per bank" {...register('bankAccountName')} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end mt-8">
        <button type="submit" disabled={!canNext} className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed">
          {t.next} →
        </button>
      </div>
    </form>
  )
}
