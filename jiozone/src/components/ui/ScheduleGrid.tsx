'use client'
// src/components/ui/ScheduleGrid.tsx
// Reusable schedule grid — shows which hours are PEAK/NORMAL/QUIET and what
// discount applies. Used on:
//   • /pay/[merchantRef]  — CouponSection, MemberSection
//   • Coupon claim page   — preview before buying
//   • Merchant admin      — schedule review
import { useState } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ScheduleSlot {
  dayOfWeek:    number                           // 1-5 = Mon-Fri; 0=Sun, 6=Sat, 99=PH
  hourSlot:     number                           // 0-23
  scenarioType: 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED'
}

export interface ScenarioDiscounts {
  peakPct:   number
  normalPct: number
  quietPct:  number
}

interface Props {
  slots:              ScheduleSlot[]
  discounts:          ScenarioDiscounts
  /** Highlight the cell for the current moment */
  currentHour?:       number
  currentDayOfWeek?:  number   // 0-6 from Date.getDay(), or 99 for PH
  /** If true, show a compact single-column debug mode for all 24h */
  debug?:             boolean
}

// ── Constants ──────────────────────────────────────────────────────────────────

const WEEKDAY_COLS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
]

const WEEKEND_COLS = [
  { day: 0,  label: 'Sun' },
  { day: 6,  label: 'Sat' },
  { day: 99, label: 'PH'  },
]

// ── Helpers ────────────────────────────────────────────────────────────────────

function hourLabel(h: number) {
  if (h === 0)  return '12am'
  if (h < 12)  return `${h}am`
  if (h === 12) return '12pm'
  return `${h - 12}pm`
}

function pctFor(scenario: 'PEAK' | 'NORMAL' | 'QUIET', d: ScenarioDiscounts): number {
  if (scenario === 'PEAK')  return d.peakPct
  if (scenario === 'QUIET') return d.quietPct
  return d.normalPct
}

function cellContent(scenario: 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED', d: ScenarioDiscounts): string {
  if (scenario === 'CLOSED') return '—'
  const pct = pctFor(scenario, d)
  return pct > 0 ? `${pct}%` : 'open'
}

function cellClass(
  scenario: 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED',
  d: ScenarioDiscounts,
  isCurrent: boolean,
): string {
  const ring = isCurrent
    ? 'ring-2 ring-gray-800 ring-offset-1 font-bold z-10 relative '
    : ''

  if (scenario === 'CLOSED') {
    return ring + 'bg-gray-50 text-gray-300'
  }

  const pct = pctFor(scenario, d)

  if (pct === 0) {
    // Open but no discount — warm neutral
    return ring + 'bg-orange-50 text-orange-400'
  }

  // Has discount — colour by scenario
  if (scenario === 'PEAK')   return ring + 'bg-blue-100 text-blue-700 font-semibold'
  if (scenario === 'QUIET')  return ring + 'bg-emerald-100 text-emerald-700 font-semibold'
  /* NORMAL */               return ring + 'bg-indigo-50 text-indigo-600 font-semibold'
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function ScheduleGrid({
  slots, discounts, currentHour, currentDayOfWeek, debug = false,
}: Props) {
  const isWeekend = currentDayOfWeek === 0 || currentDayOfWeek === 6 || currentDayOfWeek === 99
  const [tab, setTab] = useState<'weekday' | 'weekend'>(isWeekend ? 'weekend' : 'weekday')

  const cols    = tab === 'weekday' ? WEEKDAY_COLS : WEEKEND_COLS
  const tabDays = cols.map(c => c.day)

  // ── Build day→hour→scenario map ───────────────────────────────
  const slotMap = new Map<number, Map<number, 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED'>>()
  for (const s of slots) {
    if (!slotMap.has(s.dayOfWeek)) slotMap.set(s.dayOfWeek, new Map())
    slotMap.get(s.dayOfWeek)!.set(s.hourSlot, s.scenarioType)
  }

  function getScenario(day: number, hour: number): 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED' {
    return slotMap.get(day)?.get(hour) ?? 'CLOSED'
  }

  // ── Show only hours with at least one non-CLOSED slot in this tab ──
  const activeHours = Array.from({ length: 24 }, (_, i) => i).filter(h =>
    debug
      ? true
      : tabDays.some(d => {
          const s = slotMap.get(d)?.get(h)
          return s && s !== 'CLOSED'
        })
  )

  // ── Colour legend ─────────────────────────────────────────────
  const hasDiscount = discounts.peakPct > 0 || discounts.normalPct > 0 || discounts.quietPct > 0
  const legendItems = [
    discounts.peakPct   > 0 && { label: `Peak ${discounts.peakPct}%`,   cls: 'bg-blue-100 text-blue-700'         },
    discounts.normalPct > 0 && { label: `Normal ${discounts.normalPct}%`, cls: 'bg-indigo-50 text-indigo-600'   },
    discounts.quietPct  > 0 && { label: `Quiet ${discounts.quietPct}%`, cls: 'bg-emerald-100 text-emerald-700'   },
    { label: 'Open (no discount)', cls: 'bg-orange-50 text-orange-400' },
  ].filter(Boolean) as { label: string; cls: string }[]

  return (
    <div className="space-y-2">

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
        {(['weekday', 'weekend'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'weekday' ? 'Weekday' : 'Weekend & PH'}
          </button>
        ))}
      </div>

      {/* Grid */}
      {activeHours.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-4">No schedule configured</p>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr>
                {/* Hour label column */}
                <th className="w-8" />
                {cols.map(c => (
                  <th
                    key={c.day}
                    className={`text-center pb-1 font-semibold text-[10px] ${
                      currentDayOfWeek === c.day ? 'text-gray-900' : 'text-gray-400'
                    }`}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeHours.map(h => (
                <tr key={h}>
                  <td className={`pr-1.5 text-right leading-none py-[2px] ${
                    currentHour === h ? 'text-gray-900 font-bold text-[10px]' : 'text-gray-400 text-[9px]'
                  }`}>
                    {hourLabel(h)}
                  </td>
                  {cols.map(c => {
                    const scenario  = getScenario(c.day, h)
                    const isCurrent = currentHour === h && currentDayOfWeek === c.day
                    return (
                      <td key={c.day} className="px-[2px] py-[2px]">
                        <div className={`rounded text-center py-[5px] px-1 leading-none ${cellClass(scenario, discounts, isCurrent)}`}>
                          {cellContent(scenario, discounts)}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Legend */}
      {hasDiscount && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {legendItems.map(item => (
            <span key={item.label} className={`text-[9px] px-1.5 py-0.5 rounded ${item.cls}`}>
              {item.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
