'use client'
// src/app/merchant/dashboard/schedule/ScheduleClient.tsx

import { useState, useCallback, useRef, useEffect } from 'react'
import { Calendar, AlertTriangle, Check, Loader2, ChevronDown } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import { SCHEDULE_TEMPLATES } from '@/lib/scheduleTemplates'
import type { ScenarioType } from '@prisma/client'
import type { ScheduleGrid, TierDiscount } from './page'

// ─── Constants ────────────────────────────────────────────

const CYCLE: ScenarioType[] = ['PEAK', 'NORMAL', 'QUIET', 'CLOSED']
const WEEKDAY_DOW = [1, 2, 3, 4, 5]
const WEEKEND_DOW = [6, 0, 99]
type TabType = 'weekday' | 'weekend'

const CELL_STYLE: Record<ScenarioType, { bg: string; text: string; hover: string }> = {
  PEAK:   { bg: '#EF4444', text: '#ffffff', hover: '#DC2626' },
  NORMAL: { bg: '#93C5FD', text: '#1E3A5F', hover: '#7DB4F7' },
  QUIET:  { bg: '#D1FAE5', text: '#166534', hover: '#A7F3D0' },
  CLOSED: { bg: 'var(--color-background-secondary)', text: 'var(--color-text-tertiary)', hover: 'var(--color-background-secondary)' },
}

const LEGEND_DOT: Record<ScenarioType, string> = {
  PEAK: '#EF4444', NORMAL: '#93C5FD', QUIET: '#D1FAE5', CLOSED: 'var(--color-background-secondary)',
}

interface Props {
  merchantId: string
  schedule:   ScheduleGrid
  tiers:      TierDiscount[]
}

function hourLabel(h: number) {
  if (h === 0)  return '12am'
  if (h < 12)   return `${h}am`
  if (h === 12) return '12pm'
  return `${h - 12}pm`
}

// ─── Load Template Dropdown ───────────────────────────────

function LoadTemplateDropdown({ lang, onLoad }: {
  lang:   'en' | 'zh' | 'ms'
  onLoad: (weekday: Record<number, ScenarioType>, weekend: Record<number, ScenarioType>) => void
}) {
  const [open,     setOpen]     = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const labelKey = lang === 'zh' ? 'labelZh' : lang === 'ms' ? 'labelMs' : 'labelEn'
  const descKey  = lang === 'zh' ? 'descZh'  : lang === 'ms' ? 'descMs'  : 'descEn'
  const defaultLabel = lang === 'zh' ? '载入模板' : lang === 'ms' ? 'Muat templat' : 'Load template'

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors max-w-[200px]"
      >
        <span className="truncate">
          {selected ?? defaultLabel}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        // left-0 so it aligns to button's left edge — prevents overflow on mobile
        <div className="absolute left-0 top-full mt-1.5 w-60 bg-white border border-gray-200 rounded-xl shadow-lg z-20 overflow-hidden">
          {SCHEDULE_TEMPLATES.map(tpl => (
            <button
              key={tpl.key}
              onClick={() => {
                onLoad(tpl.weekday as Record<number, ScenarioType>, tpl.weekend as Record<number, ScenarioType>)
                setSelected(tpl[labelKey])
                setOpen(false)
              }}
              className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0"
            >
              <p className="text-xs font-medium text-gray-800">{tpl[labelKey]}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{tpl[descKey]}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Tap Hint Animation ───────────────────────────────────

function ScheduleTapHint() {
  const boxRef    = useRef<HTMLDivElement>(null)
  const fingerRef = useRef<HTMLDivElement>(null)
  const rippleRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(true)

  const cells = [
    { id: 'hint-c4', next: 'quiet'  },
    { id: 'hint-c5', next: 'quiet'  },
    { id: 'hint-c1', next: 'peak'   },
    { id: 'hint-c7', next: 'normal' },
    { id: 'hint-c4', next: 'peak'   },
  ]

  const COLOR: Record<string, string> = {
    peak:   '#f87171',
    normal: '#93c5fd',
    quiet:  '#bbf7d0',
    closed: '#e5e7eb',
  }

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

    const reset = () => {
      const init: Record<string, string> = {
        c1:'normal',c2:'normal',c3:'normal',
        c4:'peak',  c5:'peak',  c6:'peak',
        c7:'quiet', c8:'quiet', c9:'quiet',
      }
      Object.keys(init).forEach(id => {
        const el = document.getElementById('hint-' + id)
        if (el) el.style.background = COLOR[init[id]]
      })
    }

    // Auto-collapse after 15s
    const autoClose = setTimeout(() => { if (!cancelled) setOpen(false) }, 15000)

    const run = async () => {
      await sleep(600)
      let step = 0
      while (!cancelled) {
        const { id, next } = cells[step % cells.length]
        const cell   = document.getElementById(id)
        const box    = boxRef.current
        const finger = fingerRef.current
        const ripple = rippleRef.current
        if (!cell || !box || !finger || !ripple) { await sleep(200); continue }

        const br = box.getBoundingClientRect()
        const cr = cell.getBoundingClientRect()
        const x  = cr.left - br.left + cr.width / 2
        const y  = cr.top  - br.top  + cr.height / 2

        finger.style.transition = 'left 0.4s ease, top 0.4s ease'
        finger.style.left = (x - 10) + 'px'
        finger.style.top  = (y - 14) + 'px'
        await sleep(450)

        finger.style.transform = 'scale(0.82)'
        ripple.style.left = (x - 20) + 'px'
        ripple.style.top  = (y - 20) + 'px'
        ripple.className = 'ripple'
        void ripple.offsetWidth
        ripple.className = 'ripple go'
        await sleep(150)

        if (cell) cell.style.background = COLOR[next]
        await sleep(150)
        finger.style.transform = ''
        await sleep(600)

        step++
        if (step % cells.length === 0) {
          await sleep(400)
          reset()
          await sleep(800)
        }
      }
    }

    run()
    return () => { cancelled = true; clearTimeout(autoClose) }
  }, [open])

  return (
    <div className="mb-5 border border-blue-100 rounded-xl overflow-hidden bg-white">
      {/* Toggle bar */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs text-gray-400 hover:bg-gray-50 transition-colors"
      >
        <span>💡 How to edit the schedule</span>
        <span className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>

      {/* Collapsible content */}
      <div style={{
        maxHeight: open ? '300px' : '0px',
        overflow: 'hidden',
        transition: 'max-height 0.4s ease',
      }}>
        <div
          ref={boxRef}
          className="relative p-4 select-none"
          style={{ userSelect: 'none' }}
        >
          <p className="text-xs text-center text-gray-400 mb-3">Tap any cell to cycle through statuses</p>
          <div style={{ display:'grid', gridTemplateColumns:'36px 1fr 1fr 1fr', gap:'3px' }}>
            <div /><div className="text-[10px] font-semibold text-center text-gray-500 pb-1">Mon</div>
            <div className="text-[10px] font-semibold text-center text-gray-500 pb-1">Tue</div>
            <div className="text-[10px] font-semibold text-center text-gray-500 pb-1">Wed</div>
            <div className="text-[10px] text-gray-400 flex items-center">10am</div>
            <div id="hint-c1" style={{ height:28, borderRadius:6, background:'#93c5fd', transition:'background 0.3s' }} />
            <div id="hint-c2" style={{ height:28, borderRadius:6, background:'#93c5fd', transition:'background 0.3s' }} />
            <div id="hint-c3" style={{ height:28, borderRadius:6, background:'#93c5fd', transition:'background 0.3s' }} />
            <div className="text-[10px] text-gray-400 flex items-center">12pm</div>
            <div id="hint-c4" style={{ height:28, borderRadius:6, background:'#f87171', transition:'background 0.3s' }} />
            <div id="hint-c5" style={{ height:28, borderRadius:6, background:'#f87171', transition:'background 0.3s' }} />
            <div id="hint-c6" style={{ height:28, borderRadius:6, background:'#f87171', transition:'background 0.3s' }} />
            <div className="text-[10px] text-gray-400 flex items-center">2pm</div>
            <div id="hint-c7" style={{ height:28, borderRadius:6, background:'#bbf7d0', transition:'background 0.3s' }} />
            <div id="hint-c8" style={{ height:28, borderRadius:6, background:'#bbf7d0', transition:'background 0.3s' }} />
            <div id="hint-c9" style={{ height:28, borderRadius:6, background:'#bbf7d0', transition:'background 0.3s' }} />
          </div>

          <div ref={fingerRef} style={{ position:'absolute', fontSize:24, pointerEvents:'none', zIndex:10, transition:'transform 0.15s', left:'-60px', top:'0px' }}>👆</div>
          <style>{`.ripple{position:absolute;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,0.6);pointer-events:none;transform:scale(0);z-index:9}.ripple.go{animation:rpl 0.4s ease-out forwards}@keyframes rpl{from{transform:scale(0);opacity:.8}to{transform:scale(2.5);opacity:0}}`}</style>
          <div ref={rippleRef} className="ripple" />
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────

export default function ScheduleClient({ merchantId, schedule: init, tiers }: Props) {
  const { t, lang } = useLang()

  const [grid,    setGrid]    = useState<ScheduleGrid>({
    weekday: init.weekday.map(col => [...col]),
    weekend: init.weekend.map(col => [...col]),
  })
  const [tab,     setTab]     = useState<TabType>('weekday')
  const [saving,  setSaving]  = useState(false)
  const [saved,   setSaved]   = useState(false)
  const [error,   setError]   = useState<string | null>(null)

  const cols    = grid[tab]
  const dayKeys = tab === 'weekday'
    ? [t.mon, t.tue, t.wed, t.thu, t.fri]
    : [t.sat, t.sun, t.publicHoliday]

  const toggleCell = useCallback((ci: number, hour: number) => {
    setGrid(prev => {
      const next = { weekday: prev.weekday.map(c => [...c]), weekend: prev.weekend.map(c => [...c]) }
      const cur  = next[tab][ci][hour]
      next[tab][ci][hour] = CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length]
      return next
    })
    setSaved(false); setError(null)
  }, [tab])

  const fillAll = (type: ScenarioType) => {
    setGrid(prev => ({ ...prev, [tab]: prev[tab].map(() => Array(24).fill(type) as ScenarioType[]) }))
    setSaved(false); setError(null)
  }

  const loadTemplate = (
    weekday: Record<number, ScenarioType>,
    weekend: Record<number, ScenarioType>
  ) => {
    const toArray = (tpl: Record<number, ScenarioType>): ScenarioType[] =>
      Array.from({ length: 24 }, (_, h) => tpl[h] ?? 'NORMAL')
    setGrid({
      weekday: WEEKDAY_DOW.map(() => toArray(weekday)),
      weekend: WEEKEND_DOW.map(() => toArray(weekend)),
    })
    setSaved(false); setError(null)
  }

  const copyFromWeekday = () => {
    setGrid(prev => ({ ...prev, weekend: prev.weekday.slice(0, 3).map(col => [...col]) }))
    setSaved(false); setError(null)
  }

  const handleSave = async () => {
    setSaving(true); setError(null); setSaved(false)
    const rows: { scheduleType: 'WEEKDAY'|'WEEKEND_PH'; dayOfWeek: number; hourSlot: number; scenarioType: ScenarioType }[] = []
    ;(['weekday', 'weekend'] as TabType[]).forEach(type => {
      const dow = type === 'weekday' ? WEEKDAY_DOW : WEEKEND_DOW
      grid[type].forEach((col, ci) => {
        col.forEach((sc, h) => rows.push({ scheduleType: type === 'weekday' ? 'WEEKDAY' : 'WEEKEND_PH', dayOfWeek: dow[ci], hourSlot: h, scenarioType: sc }))
      })
    })
    try {
      const res = await fetch('/api/merchants/dashboard/schedule', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows }),
      })
      if (!res.ok) throw new Error()
      setSaved(true)
    } catch {
      setError(t.scheduleError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl">

      <div className="flex items-center gap-2.5 mb-1">
        <Calendar className="w-5 h-5 text-gray-400" />
        <h1 className="text-lg font-semibold text-gray-900">{t.scheduleTitle}</h1>
      </div>
      <p className="text-sm text-gray-500 mb-5 ml-7">{t.scheduleSub}</p>

      <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-5">
        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-700 leading-relaxed">{t.scheduleInfo}</p>
      </div>

      <ScheduleTapHint />

      {/* Tab row + template */}
      <div className="flex items-center gap-2 flex-wrap mb-5">
        <div className="flex gap-0 border border-gray-200 rounded-lg overflow-hidden w-fit">
          {(['weekday', 'weekend'] as TabType[]).map(ty => (
            <button key={ty} onClick={() => setTab(ty)}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                tab === ty ? 'bg-white text-gray-900' : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}>
              {ty === 'weekday' ? t.tabWeekday : t.tabWeekend}
            </button>
          ))}
        </div>
        <LoadTemplateDropdown lang={lang as 'en'|'zh'|'ms'} onLoad={loadTemplate} />
      </div>

      {/* Legend — consistent color squares */}
      <div className="flex gap-4 mb-4 flex-wrap">
        {(Object.keys(LEGEND_DOT) as ScenarioType[]).map(sc => (
          <div key={sc} className="flex items-center gap-1.5 text-xs text-gray-600">
            <div
              className="w-3 h-3 rounded-sm flex-shrink-0"
              style={{
                background:  LEGEND_DOT[sc],
                border:      sc === 'CLOSED' ? '1.5px solid #D1D5DB' : 'none',
              }}
            />
            <span>
              {sc === 'PEAK'   && t.scenarioPeak}
              {sc === 'NORMAL' && t.scenarioNormal}
              {sc === 'QUIET'  && t.scenarioQuiet}
              {sc === 'CLOSED' && t.scenarioClosed}
            </span>
          </div>
        ))}
      </div>

      {/* Grid — full width, columns auto-sized */}
      <div className="rounded-xl border border-gray-200 mb-5 overflow-hidden">
        <table className="border-collapse w-full text-xs table-fixed">
          <thead>
            <tr>
              <th className="w-10 bg-gray-50 border-b border-r border-gray-200 px-1 py-2 text-right text-gray-400 font-normal" />
              {dayKeys.map((day, ci) => (
                <th key={ci} className="bg-gray-50 border-b border-gray-200 px-1 py-2 text-center text-gray-600 font-medium text-[11px]">{day}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 24 }, (_, h) => (
              <tr key={h}>
                <td className="h-[28px] px-1 text-right text-[10px] text-gray-400 bg-gray-50 border-r border-gray-100 whitespace-nowrap align-middle">
                  {hourLabel(h)}
                </td>
                {cols.map((_, ci) => {
                  const sc    = cols[ci][h]
                  const style = CELL_STYLE[sc]
                  return (
                    <td key={ci}
                      onClick={() => toggleCell(ci, h)}
                      title={sc}
                      className="h-[28px] border border-gray-100 cursor-pointer text-center align-middle transition-colors select-none"
                      style={{ background: style.bg, color: style.text }}
                      onMouseEnter={e => (e.currentTarget.style.background = style.hover)}
                      onMouseLeave={e => (e.currentTarget.style.background = style.bg)}
                    />
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-jio-blue text-white hover:opacity-90 disabled:opacity-60 transition-opacity">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : null}
          {saving ? t.scheduleSaving : saved ? t.scheduleSaved : t.scheduleSave}
        </button>
        {(['PEAK','NORMAL','QUIET','CLOSED'] as ScenarioType[]).map(sc => (
          <button key={sc} onClick={() => fillAll(sc)}
            className="px-3 py-2 text-xs rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
            {sc === 'PEAK' && t.fillPeak}{sc === 'NORMAL' && t.fillNormal}
            {sc === 'QUIET' && t.fillQuiet}{sc === 'CLOSED' && t.fillClosed}
          </button>
        ))}
        {tab === 'weekend' && (
          <button onClick={copyFromWeekday}
            className="px-3 py-2 text-xs rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors">
            {t.copyFromWeekday}
          </button>
        )}
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-600 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />{error}
        </p>
      )}
    </div>
  )
}
