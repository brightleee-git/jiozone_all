'use client'
import { useState, useRef } from 'react'
import { User, Lock, Camera, Check, Loader2, Eye, EyeOff } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

interface UserData {
  id:        string
  name:      string | null
  email:     string | null
  avatarUrl: string | null
  birthday:  string | null  // "YYYY-MM-DD"
}

function Section({ icon: Icon, title, children }: {
  icon: React.ElementType; title: string; children: React.ReactNode
}) {
  return (
    <div className="card p-5 mb-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="w-4 h-4 text-jio-blue" />
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      </div>
      {children}
    </div>
  )
}

export default function UserProfileClient({ user: initial }: { user: UserData }) {
  const { t } = useLang()

  // ── Avatar ───────────────────────────────────────────────
  const [avatarUrl,     setAvatarUrl]     = useState(initial.avatarUrl)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingAvatar(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch('/api/user/avatar', { method: 'POST', body: form })
      const data = await res.json()
      if (res.ok) setAvatarUrl(data.url)
    } finally {
      setUploadingAvatar(false)
      e.target.value = ''
    }
  }

  // ── Profile fields ───────────────────────────────────────
  const [name,       setName]       = useState(initial.name ?? '')
  const [email,      setEmail]      = useState(initial.email ?? '')
  const [birthday,   setBirthday]   = useState(initial.birthday ?? '')
  const [savingInfo, setSavingInfo] = useState(false)
  const [infoMsg,    setInfoMsg]    = useState('')
  const [infoError,  setInfoError]  = useState('')

  const infoChanged = name !== (initial.name ?? '') || email !== (initial.email ?? '') || birthday !== (initial.birthday ?? '')

  const handleSaveInfo = async () => {
    setSavingInfo(true); setInfoMsg(''); setInfoError('')
    try {
      const res = await fetch('/api/user/profile', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          name:     name.trim()     || undefined,
          email:    email.trim()    || undefined,
          birthday: birthday        || null,
        }),
      })
      const data = await res.json()
      if (res.ok) setInfoMsg(t.uprofSaved)
      else        setInfoError(data.error ?? t.uprofSaveFailed)
    } catch {
      setInfoError('Failed to save.')
    } finally {
      setSavingInfo(false)
    }
  }

  // ── Password ─────────────────────────────────────────────
  const [currentPw, setCurrentPw] = useState('')
  const [newPw,     setNewPw]     = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showPw,    setShowPw]    = useState(false)
  const [savingPw,  setSavingPw]  = useState(false)
  const [pwMsg,     setPwMsg]     = useState('')
  const [pwError,   setPwError]   = useState('')

  const handleChangePw = async () => {
    setPwMsg(''); setPwError('')
    if (newPw.length < 8)    { setPwError(t.uprofPwShort); return }
    if (newPw !== confirmPw) { setPwError(t.uprofPwMismatch); return }
    setSavingPw(true)
    try {
      const res  = await fetch('/api/user/password', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      })
      const data = await res.json()
      if (res.ok) { setPwMsg(t.uprofPwSaved); setCurrentPw(''); setNewPw(''); setConfirmPw('') }
      else        setPwError(data.error ?? t.uprofPwFailed)
    } catch {
      setPwError(t.uprofPwFailed)
    } finally {
      setSavingPw(false)
    }
  }

  const initials = (initial.name ?? initial.email ?? '?')[0].toUpperCase()

  return (
    <div className="max-w-xl">
      <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.uprofTitle}</h1>

      {/* ── Avatar ── */}
      <div className="card p-5 mb-5 flex items-center gap-4">
        <div className="relative flex-shrink-0">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-jio-blue flex items-center justify-center">
              <span className="text-white font-bold text-xl">{initials}</span>
            </div>
          )}
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploadingAvatar}
            className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors"
          >
            {uploadingAvatar
              ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
              : <Camera className="w-3.5 h-3.5 text-gray-500" />
            }
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">{initial.name ?? 'User'}</p>
          <p className="text-xs text-gray-400 mt-0.5">{initial.email}</p>
          <button
            onClick={() => fileRef.current?.click()}
            className="text-xs text-jio-blue hover:underline mt-1"
          >
            {t.uprofChangePhoto}
          </button>
        </div>
      </div>

      {/* ── Info ── */}
      <Section icon={User} title={t.uprofPersonalInfo}>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofDisplayName}</label>
            <input
              className="input"
              value={name}
              onChange={e => { setName(e.target.value); setInfoMsg(''); setInfoError('') }}
              placeholder={t.uprofNamePh}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofEmail}</label>
            <input
              className="input"
              type="email"
              value={email}
              onChange={e => { setEmail(e.target.value); setInfoMsg(''); setInfoError('') }}
              placeholder="you@email.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofBirthday}</label>
            <input
              className="input"
              type="date"
              value={birthday}
              onChange={e => { setBirthday(e.target.value); setInfoMsg(''); setInfoError('') }}
            />
          </div>

          {infoMsg   && <p className="text-xs text-green-600">{infoMsg}</p>}
          {infoError && <p className="text-xs text-red-500">{infoError}</p>}

          <button
            onClick={handleSaveInfo}
            disabled={savingInfo || !infoChanged}
            className="btn-primary px-5 flex items-center gap-1.5 disabled:opacity-50"
          >
            {savingInfo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {t.uprofSave}
          </button>
        </div>
      </Section>

      {/* ── Password ── */}
      <Section icon={Lock} title={t.uprofChangePw}>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofCurrentPw}</label>
            <div className="relative">
              <input
                className="input pr-10"
                type={showPw ? 'text' : 'password'}
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                placeholder={t.uprofCurrentPwPh}
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofNewPw}</label>
            <input
              className="input"
              type={showPw ? 'text' : 'password'}
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              placeholder={t.uprofNewPwPh}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.uprofConfirmPw}</label>
            <input
              className="input"
              type={showPw ? 'text' : 'password'}
              value={confirmPw}
              onChange={e => setConfirmPw(e.target.value)}
              placeholder={t.uprofConfirmPwPh}
              autoComplete="new-password"
            />
          </div>

          {pwError && <p className="text-xs text-red-500">{pwError}</p>}
          {pwMsg   && <p className="text-xs text-green-600">{pwMsg}</p>}

          <button
            onClick={handleChangePw}
            disabled={savingPw || !currentPw || !newPw || !confirmPw}
            className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {savingPw && <Loader2 className="w-4 h-4 animate-spin" />}
            {t.uprofUpdatePw}
          </button>
        </div>
      </Section>
    </div>
  )
}
