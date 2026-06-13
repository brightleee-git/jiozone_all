'use client'

import { useEffect, useState, useCallback } from 'react'

type Merchant = {
  id:            string
  storeName:     string
  email:         string
  category:      string
  subCategory:   string | null
  halalStatus:   string
  status:        string
  country:       string
  city:          string
  payoutMethod:  string
  createdAt:     string
  planExpiresAt: string | null
  currentPlan:   { name: string; code: string } | null
}

const STATUS_CLASS: Record<string, string> = {
  PENDING:   'admin-badge-pending',
  ACTIVE:    'admin-badge-active',
  REJECTED:  'admin-badge-rejected',
  SUSPENDED: 'admin-badge-suspended',
}

const HALAL_LABELS: Record<string, string> = {
  HALAL_MALAY_OWNER:     '✓ Halal (Malay)',
  HALAL_NON_MALAY_OWNER: '✓ Halal',
  NOT_HALAL:             '— Not halal',
}

const ACTION_CFG: Record<string, { label: string; newStatus: string; cls: string }> = {
  approve:   { label: 'Approve',   newStatus: 'ACTIVE',    cls: 'admin-action-approve'   },
  reject:    { label: 'Reject',    newStatus: 'REJECTED',  cls: 'admin-action-reject'    },
  suspend:   { label: 'Suspend',   newStatus: 'SUSPENDED', cls: 'admin-action-suspend'   },
  unsuspend: { label: 'Unsuspend', newStatus: 'ACTIVE',    cls: 'admin-action-unsuspend' },
}

const FILTERS = ['ALL', 'PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED']

function daysLeft(expiresAt: string | null) {
  if (!expiresAt) return null
  return Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000)
}

export default function MerchantTable() {
  const [merchants, setMerchants] = useState<Merchant[]>([])
  const [filter, setFilter]       = useState('ALL')
  const [search, setSearch]       = useState('')
  const [loading, setLoading]     = useState(true)
  const [modal, setModal]         = useState<{ merchant: Merchant; action: string } | null>(null)
  const [reason, setReason]       = useState('')
  const [saving, setSaving]       = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const p = new URLSearchParams()
    if (filter !== 'ALL') p.set('status', filter)
    if (search) p.set('search', search)
    const res = await fetch(`/api/admin/merchants?${p}`)
    setMerchants(await res.json())
    setLoading(false)
  }, [filter, search])

  useEffect(() => { load() }, [load])

  async function applyAction() {
    if (!modal) return
    setSaving(true)
    await fetch('/api/admin/merchants', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id: modal.merchant.id, status: ACTION_CFG[modal.action].newStatus, reason }),
    })
    setModal(null)
    setReason('')
    setSaving(false)
    load()
  }

  return (
    <>
      {/* Toolbar */}
      <div className="flex flex-wrap gap-3 mb-4 items-center">
        <input
          type="text"
          placeholder="Search name or email…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="admin-input !w-64 !py-2"
        />
        <div className="flex gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                filter === f
                  ? 'bg-jio-teal border-jio-teal text-white'
                  : 'bg-transparent border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200'
              }`}
            >
              {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="admin-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800">
              {['Merchant', 'Category', 'Plan', 'Halal', 'Registered', 'Status', 'Actions'].map(h => (
                <th key={h} className="text-left text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center text-gray-600 py-16">Loading…</td></tr>
            ) : merchants.length === 0 ? (
              <tr><td colSpan={7} className="text-center text-gray-600 py-16">No merchants found</td></tr>
            ) : merchants.map(m => {
              const days = daysLeft(m.planExpiresAt)
              return (
                <tr key={m.id} className="border-b border-gray-800 last:border-0 hover:bg-gray-800/40 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{m.storeName}</div>
                    <div className="text-xs text-gray-500 font-mono mt-0.5">{m.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded">
                      {m.category}{m.subCategory ? ` · ${m.subCategory}` : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs text-gray-300">{m.currentPlan?.name ?? '—'}</div>
                    {days !== null && (
                      <div className={`text-xs mt-0.5 ${days <= 14 ? 'text-red-400' : days <= 30 ? 'text-amber-400' : 'text-gray-500'}`}>
                        {days > 0 ? `${days}d left` : 'Expired'}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {HALAL_LABELS[m.halalStatus] ?? m.halalStatus}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3">
                    <span className={STATUS_CLASS[m.status] ?? ''}>
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 flex-wrap">
                      {m.status === 'PENDING'   && <><Btn a="approve" onClick={() => setModal({ merchant: m, action: 'approve' })} /><Btn a="reject" onClick={() => setModal({ merchant: m, action: 'reject' })} /></>}
                      {m.status === 'ACTIVE'    && <Btn a="suspend"   onClick={() => setModal({ merchant: m, action: 'suspend'   })} />}
                      {m.status === 'SUSPENDED' && <Btn a="unsuspend" onClick={() => setModal({ merchant: m, action: 'unsuspend' })} />}
                      {m.status === 'REJECTED'  && <Btn a="approve"   onClick={() => setModal({ merchant: m, action: 'approve'   })} />}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 px-4" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="admin-card w-full max-w-md p-6">
            <h2 className="text-base font-medium text-white mb-1">{ACTION_CFG[modal.action].label} merchant</h2>
            <p className="text-sm text-gray-500 mb-4">
              {modal.action === 'approve'   && 'This will activate the merchant account.'}
              {modal.action === 'reject'    && 'This will reject the merchant application.'}
              {modal.action === 'suspend'   && 'The merchant store will be hidden from public.'}
              {modal.action === 'unsuspend' && 'This will restore the merchant to active status.'}
            </p>
            <div className="bg-gray-800 rounded-lg px-4 py-3 mb-4">
              <div className="text-sm font-medium text-white">{modal.merchant.storeName}</div>
              <div className="text-xs text-gray-500 font-mono mt-0.5">{modal.merchant.email} · {modal.merchant.city}</div>
            </div>
            <label className="block text-xs text-gray-400 mb-1.5">Reason / note (optional)</label>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={3}
              placeholder="Internal note for audit log…"
              className="admin-input resize-none"
            />
            <div className="flex gap-2 mt-4 justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm text-gray-400 border border-gray-700 rounded-lg hover:border-gray-500 hover:text-white transition-colors">
                Cancel
              </button>
              <button
                onClick={applyAction}
                disabled={saving}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 ${ACTION_CFG[modal.action].cls}`}
              >
                {saving ? 'Saving…' : ACTION_CFG[modal.action].label}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Btn({ a, onClick }: { a: string; onClick: () => void }) {
  return <button onClick={onClick} className={ACTION_CFG[a].cls}>{ACTION_CFG[a].label}</button>
}
