'use client'
// src/app/admin/dashboard/topups/TopupsTable.tsx

import { useState }  from 'react'
import {
  CheckCircle2, XCircle, FileText,
  Clock, RefreshCw,
} from 'lucide-react'
import ImageLightbox from '@/components/ui/ImageLightbox'

interface Topup {
  id:            string
  merchantName:  string
  merchantEmail: string
  amount:        number
  creditAdded:   number
  bankRef:       string | null
  receiptUrl:    string | null
  invoiceNo:     string | null
  createdAt:     string
}

export default function TopupsTable({ topups: initial }: { topups: Topup[] }) {
  const [topups,       setTopups]       = useState<Topup[]>(initial)
  const [loading,      setLoading]      = useState<string | null>(null)
  const [rejectId,     setRejectId]     = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [error,        setError]        = useState<string | null>(null)
  const [lightboxUrl,  setLightboxUrl]  = useState<string | null>(null)

  const handleAction = async (topupId: string, action: 'APPROVE' | 'REJECT') => {
    setLoading(topupId)
    setError(null)
    try {
      const res = await fetch('/api/admin/topups', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topupId,
          action,
          rejectedReason: action === 'REJECT' ? rejectReason : undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Action failed')
      setTopups(prev => prev.filter(t => t.id !== topupId))
      setRejectId(null)
      setRejectReason('')
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(null)
    }
  }

  if (topups.length === 0) {
    return (
      <div className="admin-card p-12 text-center">
        <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-gray-700" />
        <p className="text-sm text-gray-500">All caught up — no pending credit requests</p>
      </div>
    )
  }

  return (
    <>
      {/* Lightbox */}
      {lightboxUrl && (
        <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      )}

      <div className="space-y-3">
        {error && (
          <div className="p-3 bg-red-950 border border-red-900 rounded-xl text-sm text-red-400">
            {error}
          </div>
        )}

        {topups.map(topup => (
          <div key={topup.id} className="admin-card p-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="font-semibold text-white text-sm">
                    {topup.merchantName}
                  </span>
                  {topup.invoiceNo && (
                    <span className="font-mono text-[11px] text-gray-500 bg-gray-800 px-2 py-0.5 rounded">
                      {topup.invoiceNo}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mb-4">{topup.merchantEmail}</p>

                <div className="grid grid-cols-2 gap-x-8 gap-y-3 mb-4">
                  <div>
                    <p className="text-xs text-gray-600 mb-0.5 uppercase tracking-wide">Amount paid</p>
                    <p className="font-semibold text-white text-sm">
                      RM {topup.amount.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600 mb-0.5 uppercase tracking-wide">Credits to add</p>
                    <p className="font-semibold text-teal-400 text-sm">
                      RM {topup.creditAdded.toFixed(2)}
                    </p>
                  </div>
                  {topup.bankRef && (
                    <div className="col-span-2">
                      <p className="text-xs text-gray-600 mb-0.5 uppercase tracking-wide">Bank reference</p>
                      <p className="font-mono text-xs text-gray-300">{topup.bankRef}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-gray-600 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(topup.createdAt).toLocaleString('en-MY', {
                      day: 'numeric', month: 'short', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                  {topup.receiptUrl && (
                    <button
                      onClick={() => setLightboxUrl(topup.receiptUrl!)}
                      className="flex items-center gap-1.5 text-jio-teal hover:text-teal-300 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      View receipt
                    </button>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 flex-shrink-0">
                <button
                  onClick={() => handleAction(topup.id, 'APPROVE')}
                  disabled={!!loading}
                  className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-500 transition-colors disabled:opacity-40"
                >
                  {loading === topup.id
                    ? <RefreshCw className="w-4 h-4 animate-spin" />
                    : <CheckCircle2 className="w-4 h-4" />
                  }
                  Approve
                </button>
                <button
                  onClick={() => { setRejectId(topup.id); setRejectReason('') }}
                  disabled={!!loading}
                  className="flex items-center gap-2 px-4 py-2 bg-transparent border border-red-900 text-red-500 text-sm font-medium rounded-lg hover:bg-red-950 hover:border-red-800 transition-colors disabled:opacity-40"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </button>
              </div>
            </div>

            {/* Reject reason */}
            {rejectId === topup.id && (
              <div className="mt-4 pt-4 border-t border-gray-800">
                <label className="block text-xs font-medium text-gray-400 mb-1.5">
                  Reason for rejection
                  <span className="text-gray-600 font-normal ml-1">(shown to merchant)</span>
                </label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="e.g. Receipt unclear, please resubmit"
                  className="admin-input mb-2"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAction(topup.id, 'REJECT')}
                    disabled={!!loading}
                    className="px-4 py-1.5 bg-red-900 text-red-300 text-sm rounded-lg hover:bg-red-800 disabled:opacity-40 transition-colors"
                  >
                    Confirm Reject
                  </button>
                  <button
                    onClick={() => setRejectId(null)}
                    className="px-4 py-1.5 bg-gray-800 text-gray-400 text-sm rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  )
}
