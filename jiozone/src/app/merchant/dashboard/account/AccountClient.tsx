'use client'
import { useState } from 'react'
import {
  User, Lock, Users, Plus, Pencil,
  Check, X, Eye, EyeOff, Loader2,
  ShieldCheck, ShieldMinus, Power,
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

// ─── Types ────────────────────────────────────────────────

interface CurrentUser {
  id:    string
  name:  string
  email: string
  role:  string
}

interface StaffMember {
  id:          string
  name:        string
  email:       string
  role:        string
  isActive:    boolean
  lastLoginAt: string | null
}

interface Props {
  currentUser: CurrentUser
  staff:       StaffMember[]
  isOwner:     boolean
}

// ─── Role badge ───────────────────────────────────────────

const ROLE_BADGE: Record<string, string> = {
  OWNER:   'bg-purple-50 text-purple-700 border-purple-200',
  MANAGER: 'bg-blue-50 text-blue-700 border-blue-200',
  CASHIER: 'bg-gray-100 text-gray-600 border-gray-200',
}

function RoleBadge({ role }: { role: string }) {
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium capitalize ${ROLE_BADGE[role] ?? ROLE_BADGE.CASHIER}`}>
      {role.toLowerCase()}
    </span>
  )
}

// ─── Section wrapper ──────────────────────────────────────

function Section({ icon: Icon, title, children }: {
  icon: React.ElementType
  title: string
  children: React.ReactNode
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

// ─── Main component ───────────────────────────────────────

export default function AccountClient({ currentUser, staff: initialStaff, isOwner }: Props) {
  const { t } = useLang()

  // ── Profile ──────────────────────────────────────────────
  const [name,        setName]        = useState(currentUser.name)
  const [savingName,  setSavingName]  = useState(false)
  const [nameMsg,     setNameMsg]     = useState('')
  const [nameError,   setNameError]   = useState('')

  const handleSaveName = async () => {
    if (!name.trim()) return
    setSavingName(true)
    setNameMsg('')
    setNameError('')
    try {
      const res = await fetch('/api/merchant/account/profile', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name: name.trim() }),
      })
      if (res.ok) setNameMsg(t.acctNameSaved)
      else        setNameError(t.acctNameFailed)
    } catch {
      setNameError(t.acctNameFailed)
    } finally {
      setSavingName(false)
    }
  }

  // ── Password ─────────────────────────────────────────────
  const [currentPw,  setCurrentPw]  = useState('')
  const [newPw,      setNewPw]      = useState('')
  const [confirmPw,  setConfirmPw]  = useState('')
  const [showPw,     setShowPw]     = useState(false)
  const [savingPw,   setSavingPw]   = useState(false)
  const [pwMsg,      setPwMsg]      = useState('')
  const [pwError,    setPwError]    = useState('')

  const handleChangePassword = async () => {
    setPwMsg('')
    setPwError('')
    if (newPw.length < 8)        { setPwError(t.acctPwShort); return }
    if (newPw !== confirmPw)     { setPwError(t.acctPwMismatch); return }
    setSavingPw(true)
    try {
      const res  = await fetch('/api/merchant/account/password', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      })
      const data = await res.json()
      if (res.ok) {
        setPwMsg(t.acctPwSaved)
        setCurrentPw('')
        setNewPw('')
        setConfirmPw('')
      } else {
        setPwError(data.error ?? t.acctPwFailed)
      }
    } catch {
      setPwError(t.acctPwFailed)
    } finally {
      setSavingPw(false)
    }
  }

  // ── Staff management ─────────────────────────────────────
  const [staff,       setStaff]      = useState<StaffMember[]>(initialStaff)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId,   setEditingId]   = useState<string | null>(null)

  // Add staff form
  const [newName,     setNewName]     = useState('')
  const [newEmail,    setNewEmail]    = useState('')
  const [newRole,     setNewRole]     = useState<'MANAGER' | 'CASHIER'>('CASHIER')
  const [newPassword, setNewPassword] = useState('')
  const [addingStaff, setAddingStaff] = useState(false)
  const [addError,    setAddError]    = useState('')

  const handleAddStaff = async () => {
    setAddError('')
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 8) {
      setAddError(t.acctAddStaffValidation)
      return
    }
    setAddingStaff(true)
    try {
      const res  = await fetch('/api/merchant/staff', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name: newName.trim(), email: newEmail.trim(), role: newRole, password: newPassword }),
      })
      const data = await res.json()
      if (res.ok) {
        setStaff(prev => [...prev, data.staff])
        setShowAddForm(false)
        setNewName('')
        setNewEmail('')
        setNewPassword('')
        setNewRole('CASHIER')
      } else {
        setAddError(data.error ?? t.acctAddStaffFailed)
      }
    } catch {
      setAddError(t.acctAddStaffFailed)
    } finally {
      setAddingStaff(false)
    }
  }

  // Edit role inline
  const [editRole,    setEditRole]    = useState<string>('')
  const [savingEdit,  setSavingEdit]  = useState(false)

  const startEdit = (s: StaffMember) => {
    setEditingId(s.id)
    setEditRole(s.role)
  }

  const handleSaveRole = async (id: string) => {
    setSavingEdit(true)
    try {
      const res  = await fetch(`/api/merchant/staff/${id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ role: editRole }),
      })
      const data = await res.json()
      if (res.ok) {
        setStaff(prev => prev.map(s => s.id === id ? { ...s, role: data.staff.role } : s))
        setEditingId(null)
      }
    } finally {
      setSavingEdit(false)
    }
  }

  const handleToggleActive = async (id: string, current: boolean) => {
    try {
      const res  = await fetch(`/api/merchant/staff/${id}`, {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ isActive: !current }),
      })
      const data = await res.json()
      if (res.ok) {
        setStaff(prev => prev.map(s => s.id === id ? { ...s, isActive: data.staff.isActive } : s))
      }
    } catch {}
  }

  // ── Render ────────────────────────────────────────────────

  return (
    <div className="max-w-xl">
      <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.acctTitle}</h1>

      {/* ── My Profile ── */}
      <Section icon={User} title={t.acctMyProfile}>
        <div className="mb-1">
          <p className="text-xs text-gray-500 mb-1">{t.acctEmail}</p>
          <p className="text-sm text-gray-700 font-medium">{currentUser.email}</p>
        </div>
        <div className="flex items-center gap-2 mt-1 mb-4">
          <RoleBadge role={currentUser.role} />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.acctDisplayName}</label>
          <div className="flex gap-2">
            <input
              className="input flex-1"
              value={name}
              onChange={e => { setName(e.target.value); setNameMsg(''); setNameError('') }}
              placeholder={t.acctNamePh}
            />
            <button
              onClick={handleSaveName}
              disabled={savingName || name === currentUser.name}
              className="btn-primary px-4 flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {t.acctSave}
            </button>
          </div>
          {nameMsg   && <p className="text-xs text-green-600 mt-1.5">{nameMsg}</p>}
          {nameError && <p className="text-xs text-red-500 mt-1.5">{nameError}</p>}
        </div>
      </Section>

      {/* ── Change Password ── */}
      <Section icon={Lock} title={t.acctChangePassword}>
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.acctCurrentPw}</label>
            <div className="relative">
              <input
                className="input pr-10"
                type={showPw ? 'text' : 'password'}
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                placeholder={t.acctCurrentPwPh}
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.acctNewPw}</label>
            <input
              className="input"
              type={showPw ? 'text' : 'password'}
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              placeholder={t.acctNewPwPh}
              autoComplete="new-password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{t.acctConfirmPw}</label>
            <input
              className="input"
              type={showPw ? 'text' : 'password'}
              value={confirmPw}
              onChange={e => setConfirmPw(e.target.value)}
              placeholder={t.acctConfirmPwPh}
              autoComplete="new-password"
            />
          </div>

          {pwError && <p className="text-xs text-red-500">{pwError}</p>}
          {pwMsg   && <p className="text-xs text-green-600">{pwMsg}</p>}

          <button
            onClick={handleChangePassword}
            disabled={savingPw || !currentPw || !newPw || !confirmPw}
            className="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {savingPw && <Loader2 className="w-4 h-4 animate-spin" />}
            {t.acctUpdatePw}
          </button>
        </div>
      </Section>

      {/* ── Staff Management (OWNER only) ── */}
      {isOwner && (
        <Section icon={Users} title={t.acctStaffMgmt}>

          {/* Staff list */}
          <div className="space-y-2 mb-4">
            {staff.map(s => (
              <div
                key={s.id}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                  s.isActive ? 'border-gray-200 bg-white' : 'border-gray-100 bg-gray-50 opacity-60'
                }`}
              >
                {/* Avatar */}
                <div className="w-8 h-8 rounded-lg bg-jio-blue flex items-center justify-center flex-shrink-0">
                  <span className="text-white font-bold text-xs">{s.name[0].toUpperCase()}</span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-medium text-gray-900 truncate">{s.name}</p>
                    {s.id === currentUser.id && (
                      <span className="text-[10px] text-gray-400">{t.acctYou}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 truncate">{s.email}</p>
                </div>

                {/* Role — editable for non-owner staff */}
                {editingId === s.id ? (
                  <div className="flex items-center gap-1.5">
                    <select
                      className="text-xs border border-gray-200 rounded-lg px-2 py-1"
                      value={editRole}
                      onChange={e => setEditRole(e.target.value)}
                    >
                      <option value="MANAGER">{t.acctManager}</option>
                      <option value="CASHIER">{t.acctCashier}</option>
                    </select>
                    <button
                      onClick={() => handleSaveRole(s.id)}
                      disabled={savingEdit}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-green-50 text-green-600 hover:bg-green-100"
                    >
                      {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-gray-100 text-gray-500 hover:bg-gray-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <RoleBadge role={s.role} />

                    {/* Only allow editing non-owner staff */}
                    {s.role !== 'OWNER' && (
                      <>
                        <button
                          onClick={() => startEdit(s)}
                          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                          title={t.acctChangeRole}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(s.id, s.isActive)}
                          className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
                            s.isActive
                              ? 'hover:bg-red-50 text-gray-400 hover:text-red-500'
                              : 'hover:bg-green-50 text-gray-400 hover:text-green-500'
                          }`}
                          title={s.isActive ? t.acctDeactivate : t.acctActivate}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add staff form */}
          {showAddForm ? (
            <div className="border border-gray-200 rounded-xl p-4 space-y-3">
              <p className="text-sm font-medium text-gray-800">{t.acctAddStaff}</p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t.acctName}</label>
                  <input
                    className="input text-sm"
                    placeholder={t.acctFullNamePh}
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t.acctRole}</label>
                  <select
                    className="input text-sm"
                    value={newRole}
                    onChange={e => setNewRole(e.target.value as 'MANAGER' | 'CASHIER')}
                  >
                    <option value="CASHIER">{t.acctCashier}</option>
                    <option value="MANAGER">{t.acctManager}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t.acctEmail}</label>
                <input
                  className="input text-sm"
                  type="email"
                  placeholder={t.acctStaffEmailPh}
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t.acctTempPw}
                </label>
                <input
                  className="input text-sm"
                  type="text"
                  placeholder={t.acctNewPwPh}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                />
                <p className="text-xs text-gray-400 mt-1">
                  {t.acctTempPwHint}
                </p>
              </div>

              {addError && <p className="text-xs text-red-500">{addError}</p>}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleAddStaff}
                  disabled={addingStaff}
                  className="btn-primary flex-1 flex items-center justify-center gap-1.5"
                >
                  {addingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  {t.acctAddStaff}
                </button>
                <button
                  onClick={() => { setShowAddForm(false); setAddError('') }}
                  className="btn-secondary px-4"
                >
                  {t.acctCancel}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAddForm(true)}
              className="w-full flex items-center justify-center gap-2 p-3 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 hover:border-jio-blue hover:text-jio-blue transition-colors"
            >
              <Plus className="w-4 h-4" />
              {t.acctAddStaff}
            </button>
          )}
        </Section>
      )}
    </div>
  )
}
