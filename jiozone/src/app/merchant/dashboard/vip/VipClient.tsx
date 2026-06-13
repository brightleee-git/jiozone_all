'use client'
// src/app/merchant/dashboard/vip/VipClient.tsx

import { useState } from 'react'
import {
  Users, ChevronDown, ChevronUp,
  Save, Check, Loader2, AlertCircle, Download,
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import Collapsible from '@/components/ui/Collapsible'
import type { ScenarioType } from '@prisma/client'
import type { VipTierRow, MatrixRow, SchedulePreview } from './page'

const CELL_STYLE: Record<ScenarioType, { bg: string; text: string }> = {
  PEAK:   { bg: '#EF4444', text: '#ffffff' },
  NORMAL: { bg: '#93C5FD', text: '#1E3A5F' },
  QUIET:  { bg: '#D1FAE5', text: '#166534' },
  CLOSED: { bg: '#F3F4F6', text: '#9CA3AF' },
}

function hourLabel(h: number) {
  if (h === 0)  return '12am'
  if (h < 12)   return `${h}am`
  if (h === 12) return '12pm'
  return `${h - 12}pm`
}

const INPUT_CLS = `w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200
  focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
  bg-white text-gray-800 placeholder-gray-400 transition-all`

const NUM_INPUT_CLS = `px-3 py-2 text-sm rounded-xl border border-gray-200
  focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
  bg-white text-gray-800 transition-all text-center`

// ── Unified Schedule Preview ──────────────────────────────

function SchedulePreviewBlock({ matrix, schedule, lang }: {
  matrix:   MatrixRow[]
  schedule: SchedulePreview
  lang:     string
}) {
  const [tab,     setTab]     = useState<'weekday' | 'weekend'>('weekday')
  const [tierIdx, setTierIdx] = useState(0)

  const activeTier = matrix[tierIdx] ?? matrix[0]
  const cols = schedule[tab]

  const weekdayLabels = lang === 'zh' ? ['一','二','三','四','五'] : lang === 'ms' ? ['Isn','Sel','Rab','Kha','Jum'] : ['Mon','Tue','Wed','Thu','Fri']
  const weekendLabels = lang === 'zh' ? ['六','日','假'] : lang === 'ms' ? ['Sab','Ahd','CU'] : ['Sat','Sun','PH']
  const days = tab === 'weekday' ? weekdayLabels : weekendLabels

  const getPct = (sc: ScenarioType): number | null => {
    if (sc === 'CLOSED') return null
    if (sc === 'PEAK')   return activeTier.peakPct
    if (sc === 'NORMAL') return activeTier.normalPct
    return activeTier.quietPct
  }

  const tabLabel = (ty: 'weekday' | 'weekend') => {
    if (ty === 'weekday') return lang === 'zh' ? '工作日' : lang === 'ms' ? 'Bekerja' : 'Weekday'
    return lang === 'zh' ? '周末/假期' : lang === 'ms' ? 'Hujung minggu' : 'Weekend & PH'
  }

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
        <div className="flex gap-0 border border-gray-200 rounded-lg overflow-hidden w-fit">
          {(['weekday', 'weekend'] as const).map(ty => (
            <button key={ty} onClick={() => setTab(ty)}
              className={`px-3 py-1.5 text-[11px] font-medium transition-colors ${
                tab === ty ? 'bg-white text-gray-800' : 'bg-gray-50 text-gray-400 hover:text-gray-600'
              }`}>
              {tabLabel(ty)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {matrix.map((row, idx) => (
            <button key={row.vipTierId ?? 'nonvip'} onClick={() => setTierIdx(idx)}
              className={`px-2.5 py-1 rounded-full border text-xs font-medium transition-colors ${
                tierIdx === idx ? 'bg-blue-50 border-blue-200 text-blue-700' : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}>
              {row.vipTierId === null
                ? (lang === 'zh' ? '非会员' : lang === 'ms' ? 'Bukan VIP' : 'Non-VIP')
                : row.tierName}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-4 mb-3 flex-wrap">
        {([
          { sc: 'PEAK'   as ScenarioType, color: '#EF4444', label: 'Peak'   },
          { sc: 'NORMAL' as ScenarioType, color: '#93C5FD', label: 'Normal' },
          { sc: 'QUIET'  as ScenarioType, color: '#D1FAE5', label: 'Quiet'  },
          { sc: 'CLOSED' as ScenarioType, color: '#F3F4F6', label: 'Closed', border: true },
        ]).map(item => (
          <div key={item.sc} className="flex items-center gap-1.5 text-xs text-gray-600">
            <div
              className="w-3 h-3 rounded-sm flex-shrink-0"
              style={{
                background: item.color,
                border: item.border ? '1.5px solid #D1D5DB' : 'none',
              }}
            />
            <span>{item.label}</span>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 overflow-hidden">
        <table className="border-collapse w-full text-[10px] table-fixed">
          <thead>
            <tr>
              <th className="w-10 bg-gray-50 border-b border-r border-gray-200 px-1.5 py-2 text-right text-gray-400 font-normal" />
              {days.map(d => (
                <th key={d} className="bg-gray-50 border-b border-gray-200 px-1 py-2 text-center text-gray-500 font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 24 }, (_, h) => (
              <tr key={h}>
                <td className="h-[26px] px-1.5 text-right text-[9px] text-gray-400 bg-gray-50 border-r border-gray-100 whitespace-nowrap align-middle">
                  {hourLabel(h)}
                </td>
                {cols.map((_, ci) => {
                  const sc  = cols[ci][h]
                  const pct = getPct(sc)
                  return (
                    <td key={ci}
                      className="h-[26px] border border-gray-100 text-center align-middle font-bold"
                      style={{ background: CELL_STYLE[sc].bg, color: CELL_STYLE[sc].text }}
                    >
                      {sc === 'CLOSED' ? '—' : pct === null || pct === 0 ? '—' : `${pct}%`}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────

function EmptyState({ onLoad, loading }: { onLoad: () => void; loading: boolean }) {
  const { t, lang } = useLang()
  const label = lang === 'zh' ? '载入默认设置' : lang === 'ms' ? 'Muat tetapan lalai' : 'Load default tiers'
  const desc  = lang === 'zh'
    ? '暂无 VIP Tier 设定。点击下方按钮载入系统默认的 Bronze / Silver / Gold 三个等级。'
    : lang === 'ms'
    ? 'Tiada tier VIP ditetapkan. Klik butang di bawah untuk memuatkan Bronze / Silver / Gold lalai.'
    : 'No VIP tiers set up yet. Click below to load the default Bronze / Silver / Gold tiers.'

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center mb-4">
        <Users className="w-7 h-7 text-blue-400" />
      </div>
      <p className="text-sm font-medium text-gray-700 mb-1">{t.vipTiers}</p>
      <p className="text-xs text-gray-400 mb-6 max-w-xs">{desc}</p>
      <button onClick={onLoad} disabled={loading}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold
          bg-blue-600 text-white hover:bg-blue-700 active:scale-95
          disabled:opacity-50 disabled:cursor-not-allowed transition-all">
        {loading
          ? <><Loader2 className="w-4 h-4 animate-spin" /> {lang === 'zh' ? '载入中…' : lang === 'ms' ? 'Memuatkan…' : 'Loading…'}</>
          : <><Download className="w-4 h-4" /> {label}</>}
      </button>
    </div>
  )
}

// ── Props ─────────────────────────────────────────────────

interface Props {
  merchantId: string
  vipTiers:   VipTierRow[]
  matrix:     MatrixRow[]
  schedule:   SchedulePreview
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

// ── Main ──────────────────────────────────────────────────

export default function VipClient({ merchantId, vipTiers: initTiers, matrix: initMatrix, schedule }: Props) {
  const { t, lang } = useLang()

  const [tiers,       setTiers]       = useState<VipTierRow[]>(initTiers)
  const [matrix,      setMatrix]      = useState<MatrixRow[]>(initMatrix)
  const [saveState,   setSaveState]   = useState<SaveState>('idle')
  const [saveError,   setSaveError]   = useState('')
  const [seedLoading, setSeedLoading] = useState(false)
  const [seedError,   setSeedError]   = useState('')

  const hasNoTiers = tiers.length === 0

  const updateTier = (idx: number, field: keyof VipTierRow, val: string | number) =>
    setTiers(prev => prev.map((t, i) => i === idx ? { ...t, [field]: val } : t))

  const updateMatrix = (idx: number, field: keyof MatrixRow, val: number) =>
    setMatrix(prev => prev.map((r, i) => i === idx ? { ...r, [field]: Math.min(100, Math.max(0, val)) } : r))

  const handleLoadDefaults = async () => {
    setSeedLoading(true); setSeedError('')
    try {
      const res = await fetch('/api/merchants/dashboard/vip', { method: 'POST' })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'Failed')
      }
      window.location.reload()
    } catch (err: any) {
      setSeedError(err.message ?? 'Failed to load defaults')
      setSeedLoading(false)
    }
  }

  // EN name auto-fills Zh + Ms so other pages don't need to change
  const handleSave = async () => {
    setSaveState('saving'); setSaveError('')
    try {
      const tiersToSave = tiers.map(t => ({
        ...t,
        tierNameZh: t.tierName,
        tierNameMs: t.tierName,
      }))
      const res = await fetch('/api/merchants/dashboard/vip', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiers: tiersToSave, matrix }),
      })
      if (!res.ok) throw new Error()
      setSaveState('saved')
      setTimeout(() => setSaveState('idle'), 3000)
    } catch {
      setSaveState('error')
      setSaveError(t.saveError)
    }
  }

  return (
    <div className="max-w-2xl pb-24">

      <div className="flex items-center gap-2.5 mb-1">
        <Users className="w-5 h-5 text-gray-400" />
        <h1 className="text-lg font-semibold text-gray-900">{t.vipTitle}</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6 ml-7">{t.vipSub}</p>

      {/* ── VIP Tiers ── */}
      <Collapsible title={t.vipTiers} defaultOpen>
        {hasNoTiers ? (
          <>
            <EmptyState onLoad={handleLoadDefaults} loading={seedLoading} />
            {seedError && (
              <p className="mt-3 text-xs text-red-500 flex items-center gap-1.5 justify-center">
                <AlertCircle className="w-3.5 h-3.5" />{seedError}
              </p>
            )}
          </>
        ) : (
          // Simple 3-row table — no boxes, no extra padding
          <div className="space-y-0">
            {/* Header */}
            <div className="grid grid-cols-[80px_1fr_1fr] gap-4 pb-2 border-b border-gray-100">
              <span className="text-xs font-medium text-gray-400">Tier</span>
              <span className="text-xs font-medium text-gray-400">
                {lang === 'zh' ? '名称' : lang === 'ms' ? 'Nama' : 'Name'}
              </span>
              <span className="text-xs font-medium text-gray-400">{t.minSpend} (MYR)</span>
            </div>
            {tiers.map((tier, idx) => (
              <div key={tier.id} className="grid grid-cols-[80px_1fr_1fr] gap-4 items-center py-3 border-b border-gray-50 last:border-0">
                <span className="text-xs text-gray-400 font-medium">Tier {tier.tierLevel}</span>
                <input
                  value={tier.tierName}
                  onChange={e => updateTier(idx, 'tierName', e.target.value)}
                  placeholder="Bronze"
                  className={INPUT_CLS}
                />
                <input
                  type="number" min={0} value={tier.minSpent}
                  onChange={e => updateTier(idx, 'minSpent', Number(e.target.value))}
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>
        )}
      </Collapsible>

      {/* ── Discount Matrix + Schedule Preview ── */}
      {!hasNoTiers && (
        <Collapsible title={t.discountMatrix} defaultOpen>
          <p className="text-xs text-gray-400 mb-4">{t.matrixSub}</p>

          {/* Matrix table — header sticky top, left col sticky left */}
          <div className="rounded-xl border border-gray-200 mb-8 overflow-auto max-h-72">
            <table className="border-collapse w-full text-sm" style={{ minWidth: 340 }}>
              <thead>
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-gray-50 border-b border-r border-gray-200 px-4 py-2.5 text-left text-xs font-medium text-gray-500 min-w-[100px]">
                    {t.tier}
                  </th>
                  <th className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200 px-3 py-2.5 text-center text-[11px] font-bold min-w-[88px]" style={{ color: '#EF4444' }}>Peak</th>
                  <th className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200 px-3 py-2.5 text-center text-[11px] font-bold min-w-[88px]" style={{ color: '#1D4ED8' }}>Normal</th>
                  <th className="sticky top-0 z-10 bg-gray-50 border-b border-gray-200 px-3 py-2.5 text-center text-[11px] font-bold min-w-[88px]" style={{ color: '#166534' }}>Quiet</th>
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, idx) => (
                  <tr key={row.vipTierId ?? 'nonvip'} className="border-b border-gray-100 last:border-0">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 text-sm font-medium text-gray-700 border-r border-gray-100">
                      {row.vipTierId === null
                        ? (lang === 'zh' ? '非会员' : lang === 'ms' ? 'Bukan VIP' : 'Non-VIP')
                        : row.tierName}
                    </td>
                    {(['peakPct', 'normalPct', 'quietPct'] as const).map(field => (
                      <td key={field} className="px-3 py-3">
                        <div className="flex items-center gap-0.5 justify-center">
                          <input type="number" min={0} max={100} value={row[field]}
                            onChange={e => updateMatrix(idx, field, Number(e.target.value))}
                            className={`${NUM_INPUT_CLS} w-14`} />
                          <span className="text-xs text-gray-400">%</span>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Schedule preview */}
          <p className="text-xs font-medium text-gray-500 mb-3">
            {lang === 'zh' ? '时段预览' : lang === 'ms' ? 'Pratonton jadual' : 'Schedule preview'}
          </p>
          <SchedulePreviewBlock matrix={matrix} schedule={schedule} lang={lang} />
        </Collapsible>
      )}

      {/* ── Fixed save bar ── */}
      {!hasNoTiers && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 px-4 py-3">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div className="text-xs">
              {saveState === 'error'  && <span className="flex items-center gap-1.5 text-red-500"><AlertCircle className="w-3.5 h-3.5" />{saveError}</span>}
              {saveState === 'saved'  && <span className="flex items-center gap-1.5 text-green-600"><Check className="w-3.5 h-3.5" />
                {lang === 'zh' ? '保存成功' : lang === 'ms' ? 'Berjaya disimpan' : 'Saved successfully'}
              </span>}
              {saveState === 'saving' && <span className="flex items-center gap-1.5 text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" />
                {lang === 'zh' ? '保存中…' : lang === 'ms' ? 'Menyimpan…' : 'Saving…'}
              </span>}
            </div>
            <button onClick={handleSave} disabled={saveState === 'saving'}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold
                bg-blue-600 text-white hover:bg-blue-700 active:scale-95
                disabled:opacity-50 disabled:cursor-not-allowed transition-all ml-auto">
              {saveState === 'saving' ? <><Loader2 className="w-4 h-4 animate-spin" /> {lang === 'zh' ? '保存中…' : lang === 'ms' ? 'Menyimpan…' : 'Saving…'}</>
              : saveState === 'saved'  ? <><Check className="w-4 h-4" /> {lang === 'zh' ? '已保存' : lang === 'ms' ? 'Disimpan' : 'Saved'}</>
              : <><Save className="w-4 h-4" /> {t.saveChanges}</>}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
