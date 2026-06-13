'use client'
// src/app/admin/dashboard/notifications/NotificationsSender.tsx

import { useState, useEffect } from 'react'
import { Send, Search, User, Store, CheckCircle2, XCircle } from 'lucide-react'

type Recipient = {
  id:    string
  name:  string | null
  email: string
  tier?: string
  role?: string
  store?: string
}

type SendResult = { id: string; sent: boolean; reason?: string }

export default function NotificationsSender() {
  const [type,       setType]       = useState<'user' | 'merchant'>('user')
  const [query,      setQuery]      = useState('')
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [selected,   setSelected]   = useState<Set<string>>(new Set())
  const [loading,    setLoading]    = useState(false)

  const [title,     setTitle]     = useState('')
  const [body,      setBody]      = useState('')
  const [actionUrl, setActionUrl] = useState('')
  const [sending,   setSending]   = useState(false)
  const [result,    setResult]    = useState<{ sentCount: number; total: number; results: SendResult[] } | null>(null)
  const [error,     setError]     = useState<string | null>(null)

  useEffect(() => {
    setSelected(new Set())
    setResult(null)
    const controller = new AbortController()
    setLoading(true)
    const t = setTimeout(() => {
      fetch(`/api/admin/notifications?type=${type}&q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then(res => res.json())
        .then(data => setRecipients(data.items ?? []))
        .catch(() => {})
        .finally(() => setLoading(false))
    }, 250)
    return () => { clearTimeout(t); controller.abort() }
  }, [type, query])

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selected.size === recipients.length) setSelected(new Set())
    else setSelected(new Set(recipients.map(r => r.id)))
  }

  const handleSend = async () => {
    if (selected.size === 0 || !title.trim() || !body.trim()) return
    setSending(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/admin/notifications', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          ids:   Array.from(selected),
          title: title.trim(),
          body:  body.trim(),
          actionUrl: actionUrl.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Send failed')
      setResult(data)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

      {/* Recipients */}
      <div className="admin-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <button
            onClick={() => setType('user')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              type === 'user' ? 'bg-jio-teal text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Users
          </button>
          <button
            onClick={() => setType('merchant')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              type === 'merchant' ? 'bg-jio-teal text-white' : 'bg-gray-800 text-gray-400 hover:text-gray-200'
            }`}
          >
            <Store className="w-3.5 h-3.5" /> Merchant staff
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="w-4 h-4 text-gray-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className="admin-input pl-9"
            placeholder="Search by name or email..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-500">
            {recipients.length} {recipients.length === 1 ? 'result' : 'results'} with a registered device
          </span>
          {recipients.length > 0 && (
            <button onClick={toggleAll} className="text-xs text-jio-teal hover:underline">
              {selected.size === recipients.length ? 'Deselect all' : 'Select all'}
            </button>
          )}
        </div>

        <div className="border border-gray-800 rounded-lg max-h-96 overflow-y-auto divide-y divide-gray-800">
          {loading ? (
            <div className="p-6 text-center text-sm text-gray-500">Loading...</div>
          ) : recipients.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">No recipients found</div>
          ) : (
            recipients.map(r => (
              <label key={r.id} className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-800/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(r.id)}
                  onChange={() => toggle(r.id)}
                  className="w-4 h-4 accent-jio-teal"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-200 truncate">{r.name || r.email}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {r.email}
                    {r.store && ` · ${r.store}`}
                    {r.role && ` · ${r.role}`}
                    {r.tier && ` · ${r.tier}`}
                  </p>
                </div>
              </label>
            ))
          )}
        </div>
      </div>

      {/* Compose */}
      <div className="admin-card p-5">
        <h2 className="text-sm font-medium text-white mb-3">
          Message {selected.size > 0 && <span className="text-gray-500 font-normal">— {selected.size} selected</span>}
        </h2>

        <div className="space-y-3">
          <input
            className="admin-input"
            placeholder="Title"
            maxLength={100}
            value={title}
            onChange={e => setTitle(e.target.value)}
          />
          <textarea
            className="admin-input min-h-24 resize-none"
            placeholder="Message body"
            maxLength={500}
            value={body}
            onChange={e => setBody(e.target.value)}
          />
          <input
            className="admin-input"
            placeholder="Action URL (optional, e.g. /user/dashboard/coupons)"
            maxLength={300}
            value={actionUrl}
            onChange={e => setActionUrl(e.target.value)}
          />

          <button
            className="admin-btn-primary flex items-center justify-center gap-2"
            disabled={sending || selected.size === 0 || !title.trim() || !body.trim()}
            onClick={handleSend}
          >
            <Send className="w-4 h-4" />
            {sending ? 'Sending...' : `Send to ${selected.size || 0}`}
          </button>

          {error && <p className="text-xs text-red-400">{error}</p>}

          {result && (
            <div className="border border-gray-800 rounded-lg p-3 text-sm">
              <p className="text-gray-300 mb-2">
                Sent to {result.sentCount} of {result.total}
              </p>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {result.results.map(r => {
                  const recipient = recipients.find(x => x.id === r.id)
                  return (
                    <div key={r.id} className="flex items-center gap-2 text-xs">
                      {r.sent
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
                        : <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />}
                      <span className="text-gray-400 truncate">{recipient?.name || recipient?.email || r.id}</span>
                      {!r.sent && <span className="text-gray-600">({r.reason})</span>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
