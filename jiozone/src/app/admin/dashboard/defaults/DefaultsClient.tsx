'use client'
// src/app/admin/dashboard/defaults/DefaultsClient.tsx

import { useState, useCallback } from 'react'
import { Check, Loader2, AlertTriangle, Info, ChevronDown } from 'lucide-react'
import { SCHEDULE_TEMPLATES } from '@/lib/scheduleTemplates'
import type { DefaultSchedule, DefaultVipTier, MatrixRow, ScenarioType, SiteConfig, UserTierConfig } from './page'

interface Props {
  schedule:   DefaultSchedule
  tiers:      DefaultVipTier[]
  matrix:     MatrixRow[]
  userTiers:  UserTierConfig[]
  siteConfig: SiteConfig
}

type TabKey = 'schedule' | 'tiers' | 'matrix' | 'userTiers' | 'features'

const CYCLE: ScenarioType[] = ['PEAK', 'NORMAL', 'QUIET', 'CLOSED']

const CELL_STYLE: Record<ScenarioType, { bg: string; text: string; hover: string }> = {
  PEAK:   { bg: '#EF4444', text: '#ffffff', hover: '#DC2626' },
  NORMAL: { bg: '#93C5FD', text: '#1E3A5F', hover: '#7DB4F7' },
  QUIET:  { bg: '#D1FAE5', text: '#166534', hover: '#A7F3D0' },
  CLOSED: { bg: 'transparent', text: '#6B7280', hover: 'transparent' },
}

const SCENARIO_LABEL: Record<ScenarioType, string> = {
  PEAK: 'Peak', NORMAL: 'Normal', QUIET: 'Quiet', CLOSED: 'Closed',
}

function hourLabel(h: number) {
  if (h === 0)  return '12am'
  if (h < 12)   return `${h}am`
  if (h === 12) return '12pm'
  return `${h - 12}pm`
}

function templateToArray(tpl: Record<number, ScenarioType>): ScenarioType[] {
  return Array.from({ length: 24 }, (_, h) => tpl[h] ?? 'NORMAL')
}

// ─── Save bar ─────────────────────────────────────────────

function SaveBar({ onSave, saving, saved, error }: {
  onSave: () => void; saving: boolean; saved: boolean; error: string | null
}) {
  return (
    <div className="flex items-center gap-3 mt-6 pt-5 border-t border-gray-800">
      <button onClick={onSave} disabled={saving}
        className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-jio-teal text-white hover:opacity-90 disabled:opacity-50 transition-opacity">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : null}
        {saving ? 'Saving…' : saved ? 'Saved' : 'Save defaults'}
      </button>
      {error && (
        <p className="text-sm text-red-400 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />{error}
        </p>
      )}
      <p className="text-xs text-gray-600 ml-auto">Only affects new merchants registered after saving.</p>
    </div>
  )
}

// ─── Schedule Tab ─────────────────────────────────────────

function ScheduleTab({ schedule, onChange }: {
  schedule: DefaultSchedule
  onChange: (s: DefaultSchedule) => void
}) {
  const [tab,          setTab]          = useState<'weekday' | 'weekend'>('weekday')
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const slots = templateToArray(schedule[tab])
  const days  = tab === 'weekday'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
    : ['Sat', 'Sun', 'PH']

  const toggle = useCallback((h: number) => {
    const next = CYCLE[(CYCLE.indexOf(slots[h]) + 1) % CYCLE.length]
    onChange({ ...schedule, [tab]: { ...schedule[tab], [h]: next } })
  }, [slots, tab, schedule, onChange])

  const fillAll = (sc: ScenarioType) => {
    const tpl = Object.fromEntries(Array.from({ length: 24 }, (_, h) => [h, sc]))
    onChange({ ...schedule, [tab]: tpl })
  }

  const loadTemplate = (key: string) => {
    const tpl = SCHEDULE_TEMPLATES.find(t => t.key === key)
    if (!tpl) return
    // Load both weekday and weekend at once
    onChange({ weekday: tpl.weekday, weekend: tpl.weekend })
    setDropdownOpen(false)
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <Info className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
        <p className="text-xs text-gray-500">
          Seeded to every new merchant on registration. Click first column to edit — all days in the tab share the same template.
        </p>
      </div>

      {/* Tab row + Load template dropdown */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="flex gap-0 border border-gray-700 rounded-lg overflow-hidden w-fit">
          {(['weekday', 'weekend'] as const).map(ty => (
            <button key={ty} onClick={() => setTab(ty)}
              className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                tab === ty ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'
              }`}>
              {ty === 'weekday' ? 'Weekday (Mon–Fri)' : 'Weekend & PH'}
            </button>
          ))}
        </div>

        {/* Load template dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(o => !o)}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white transition-colors"
          >
            Load template
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-56 bg-gray-800 border border-gray-700 rounded-xl shadow-xl z-10 overflow-hidden">
              {SCHEDULE_TEMPLATES.map(tpl => (
                <button
                  key={tpl.key}
                  onClick={() => loadTemplate(tpl.key)}
                  className="w-full text-left px-4 py-3 hover:bg-gray-700 transition-colors border-b border-gray-700 last:border-0"
                >
                  <p className="text-xs font-medium text-gray-200">{tpl.labelEn}</p>
                  <p className="text-[10px] text-gray-500 mt-0.5">{tpl.descEn}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-3 mb-3 flex-wrap">
        {(Object.keys(SCENARIO_LABEL) as ScenarioType[]).map(sc => (
          <div key={sc} className="flex items-center gap-1.5 text-xs text-gray-500">
            <div className="w-2.5 h-2.5 rounded-sm border border-gray-700"
              style={{ background: sc === 'CLOSED' ? 'transparent' : CELL_STYLE[sc].bg }} />
            {SCENARIO_LABEL[sc]}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="overflow-x-auto rounded-lg border border-gray-800">
        <table className="border-collapse w-full text-xs" style={{ minWidth: 380 }}>
          <thead>
            <tr>
              <th className="w-12 bg-gray-900 border-b border-r border-gray-800 px-2 py-2 text-right text-gray-600 font-normal" />
              {days.map(d => (
                <th key={d} className="bg-gray-900 border-b border-gray-800 px-1 py-2 text-center text-gray-400 font-medium">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 24 }, (_, h) => {
              const sc    = slots[h]
              const style = CELL_STYLE[sc]
              return (
                <tr key={h}>
                  <td className="h-[26px] px-2 text-right text-[10px] text-gray-600 bg-gray-900 border-r border-gray-800 whitespace-nowrap align-middle">
                    {hourLabel(h)}
                  </td>
                  {days.map((_, di) => (
                    <td key={di}
                      onClick={() => di === 0 && toggle(h)}
                      className="h-[26px] border border-gray-800 text-center align-middle font-bold text-[10px] transition-colors select-none"
                      style={{
                        background: di === 0 ? style.bg : (sc === 'CLOSED' ? 'transparent' : style.bg + '55'),
                        color:      style.text,
                        cursor:     di === 0 ? 'pointer' : 'default',
                      }}
                      onMouseEnter={e => { if (di === 0) e.currentTarget.style.background = style.hover }}
                      onMouseLeave={e => { if (di === 0) e.currentTarget.style.background = di === 0 ? style.bg : (sc === 'CLOSED' ? 'transparent' : style.bg + '55') }}
                    >
                      {di === 0 ? (sc === 'CLOSED' ? '—' : SCENARIO_LABEL[sc][0]) : ''}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Fill buttons */}
      <div className="flex gap-2 mt-4 flex-wrap">
        {(Object.keys(SCENARIO_LABEL) as ScenarioType[]).map(sc => (
          <button key={sc} onClick={() => fillAll(sc)}
            className="px-3 py-1.5 text-xs rounded-lg border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-gray-200 transition-colors">
            Fill: {SCENARIO_LABEL[sc]}
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── VIP Tiers Tab ────────────────────────────────────────

function TiersTab({ tiers, onChange }: { tiers: DefaultVipTier[]; onChange: (t: DefaultVipTier[]) => void }) {
  const update = (idx: number, field: keyof DefaultVipTier, val: string | number) =>
    onChange(tiers.map((t, i) => i === idx ? { ...t, [field]: val } : t))

  return (
    <div>
      <p className="text-xs text-gray-500 mb-5 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Created for every new merchant. Merchants can rename and adjust thresholds after registration.
      </p>
      <div className="space-y-3">
        {tiers.map((tier, idx) => (
          <div key={tier.tierLevel} className="bg-gray-800/50 border border-gray-800 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-medium text-gray-400 w-14">Tier {tier.tierLevel}</span>
              <input value={tier.tierName} onChange={e => update(idx, 'tierName', e.target.value)}
                className="admin-input !py-1.5 !text-sm w-36" placeholder="Tier name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Min spend (MYR)</label>
                <input type="number" min={0} value={tier.minSpent}
                  onChange={e => update(idx, 'minSpent', Number(e.target.value))}
                  className="admin-input !py-1.5 !text-sm" />
              </div>
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Min visits</label>
                <input type="number" min={0} value={tier.minVisits}
                  onChange={e => update(idx, 'minVisits', Number(e.target.value))}
                  className="admin-input !py-1.5 !text-sm" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Matrix Tab ───────────────────────────────────────────

function MatrixTab({ matrix, onChange }: { matrix: MatrixRow[]; onChange: (m: MatrixRow[]) => void }) {
  const update = (idx: number, field: keyof MatrixRow, val: number) =>
    onChange(matrix.map((r, i) => i === idx ? { ...r, [field]: Math.min(100, Math.max(0, val)) } : r))

  return (
    <div>
      <p className="text-xs text-gray-500 mb-5 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Default discount % per VIP tier × scenario. Merchants can adjust after registration.
      </p>

      <div className="overflow-x-auto rounded-lg border border-gray-800">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Tier</th>
              <th className="text-center px-4 py-3"><span className="text-xs font-bold uppercase tracking-wide" style={{ color: '#EF4444' }}>Peak %</span></th>
              <th className="text-center px-4 py-3"><span className="text-xs font-bold uppercase tracking-wide" style={{ color: '#93C5FD' }}>Normal %</span></th>
              <th className="text-center px-4 py-3"><span className="text-xs font-bold uppercase tracking-wide" style={{ color: '#4ADE80' }}>Quiet %</span></th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, idx) => (
              <tr key={row.tierLevel} className="border-b border-gray-800 last:border-0">
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-300 font-medium">{row.tierName}</span>
                  {row.tierLevel === 0 && <span className="ml-2 text-[10px] text-gray-600">default</span>}
                </td>
                {(['peakPct', 'normalPct', 'quietPct'] as const).map(field => (
                  <td key={field} className="px-4 py-2 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <input type="number" min={0} max={100} value={row[field]}
                        onChange={e => update(idx, field, Number(e.target.value))}
                        className="admin-input !py-1 !text-sm text-center !w-16" />
                      <span className="text-xs text-gray-600">%</span>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Preview */}
      <div className="mt-5 p-4 bg-gray-900 rounded-xl border border-gray-800">
        <p className="text-xs text-gray-500 mb-3 font-medium uppercase tracking-wide">Preview</p>
        <div className="grid grid-cols-3 gap-2">
          {(['PEAK', 'NORMAL', 'QUIET'] as ScenarioType[]).map(sc => (
            <div key={sc} className="rounded-lg p-3 border"
              style={{ background: CELL_STYLE[sc].bg + '22', borderColor: CELL_STYLE[sc].bg + '44' }}>
              <p className="text-xs font-bold mb-2"
                style={{ color: sc === 'QUIET' ? '#4ADE80' : CELL_STYLE[sc].bg }}>
                {SCENARIO_LABEL[sc]}
              </p>
              {matrix.map(row => {
                const pct = sc === 'PEAK' ? row.peakPct : sc === 'NORMAL' ? row.normalPct : row.quietPct
                return (
                  <div key={row.tierLevel} className="flex justify-between text-xs text-gray-400 py-0.5">
                    <span>{row.tierName}</span>
                    <span className={pct > 0 ? 'text-white font-medium' : 'text-gray-600'}>
                      {pct > 0 ? `${pct}%` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── User Tiers Tab ───────────────────────────────────────

const TIER_BADGE: Record<string, string> = {
  STARTER:  'bg-gray-800 text-gray-400 border-gray-700',
  BRONZE:   'bg-amber-950 text-amber-400 border-amber-900',
  SILVER:   'bg-slate-800 text-slate-300 border-slate-600',
  GOLD:     'bg-yellow-950 text-yellow-400 border-yellow-900',
  PLATINUM: 'bg-purple-950 text-purple-400 border-purple-900',
}

function UserTiersTab({ userTiers, onChange }: { userTiers: UserTierConfig[]; onChange: (t: UserTierConfig[]) => void }) {
  const update = (idx: number, field: keyof UserTierConfig, val: string | number) =>
    onChange(userTiers.map((t, i) => i === idx ? { ...t, [field]: val } : t))

  return (
    <div>
      <p className="text-xs text-gray-500 mb-5 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Global user tier thresholds. Controls coupon slots, share claim limits, and expiry delay per tier.
      </p>

      <div className="overflow-x-auto rounded-lg border border-gray-800">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium w-28">Tier</th>
              <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Name</th>
              <th className="text-center text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Min spend (MYR)</th>
              <th className="text-center text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Slots</th>
              <th className="text-center text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Share limit</th>
              <th className="text-center text-xs text-gray-500 uppercase tracking-wide px-4 py-3 font-medium">Expiry delay (days)</th>
            </tr>
          </thead>
          <tbody>
            {userTiers.map((ut, idx) => (
              <tr key={ut.tier} className="border-b border-gray-800 last:border-0">
                <td className="px-4 py-3">
                  <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${TIER_BADGE[ut.tier] ?? TIER_BADGE.STARTER}`}>
                    {ut.tier}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <input
                    value={ut.tierName}
                    onChange={e => update(idx, 'tierName', e.target.value)}
                    className="admin-input !py-1.5 !text-sm w-28"
                    placeholder="Name"
                  />
                </td>
                <td className="px-4 py-2 text-center">
                  {ut.tier === 'STARTER' ? (
                    <span className="text-xs text-gray-600">—</span>
                  ) : (
                    <input
                      type="number" min={0} value={ut.minSpent}
                      onChange={e => update(idx, 'minSpent', Number(e.target.value))}
                      className="admin-input !py-1 !text-sm text-center !w-24"
                    />
                  )}
                </td>
                <td className="px-4 py-2 text-center">
                  <input
                    type="number" min={1} max={20} value={ut.slotCount}
                    onChange={e => update(idx, 'slotCount', Number(e.target.value))}
                    className="admin-input !py-1 !text-sm text-center !w-16"
                  />
                </td>
                <td className="px-4 py-2 text-center">
                  <input
                    type="number" min={1} max={1000000} value={ut.shareClaimLimit}
                    onChange={e => update(idx, 'shareClaimLimit', Number(e.target.value))}
                    className="admin-input !py-1 !text-sm text-center !w-28"
                  />
                </td>
                <td className="px-4 py-2 text-center">
                  <input
                    type="number" min={0} max={365} value={ut.expiryDelayDays}
                    onChange={e => update(idx, 'expiryDelayDays', Number(e.target.value))}
                    className="admin-input !py-1 !text-sm text-center !w-16"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary cards */}
      <div className="mt-5 grid grid-cols-2 md:grid-cols-3 gap-3">
        {userTiers.map(ut => (
          <div key={ut.tier} className={`rounded-xl p-3 border ${TIER_BADGE[ut.tier] ?? TIER_BADGE.STARTER} bg-opacity-10`}
            style={{ background: 'rgba(255,255,255,0.03)' }}>
            <p className={`text-xs font-bold mb-2 ${TIER_BADGE[ut.tier]?.split(' ')[1]}`}>{ut.tierName}</p>
            <div className="space-y-1 text-[11px] text-gray-400">
              <div className="flex justify-between"><span>Slots</span><span className="text-white font-medium">{ut.slotCount}</span></div>
              <div className="flex justify-between"><span>Share limit</span><span className="text-white font-medium">{ut.shareClaimLimit}</span></div>
              <div className="flex justify-between"><span>Expiry delay</span><span className="text-white font-medium">{ut.expiryDelayDays}d</span></div>
              {ut.tier !== 'STARTER' && (
                <div className="flex justify-between border-t border-gray-800 pt-1 mt-1">
                  <span>Min spend</span><span className="text-white font-medium">RM {ut.minSpent}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Features Tab ─────────────────────────────────────────

function Toggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-checked={on}
      role="switch"
      className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors duration-200 focus:outline-none ${
        on ? 'bg-jio-teal' : 'bg-gray-700'
      }`}
    >
      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 mt-0.5 ${
        on ? 'translate-x-5' : 'translate-x-0.5'
      }`} />
    </button>
  )
}

function FeaturesTab({ config, onChange }: { config: SiteConfig; onChange: (c: SiteConfig) => void }) {
  return (
    <div>
      <p className="text-xs text-gray-500 mb-5 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 flex-shrink-0" />
        Platform-wide feature flags. Changes take effect immediately after saving.
      </p>

      <div className="space-y-3">
        <div className="flex items-start justify-between gap-4 bg-gray-800/50 border border-gray-800 rounded-xl px-4 py-3.5">
          <div>
            <p className="text-sm font-medium text-gray-200">Allow coupon cancellation</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Users can cancel an active coupon to free up a slot immediately. No penalty applied.
            </p>
          </div>
          <Toggle
            on={config.couponCancelEnabled}
            onToggle={() => onChange({ ...config, couponCancelEnabled: !config.couponCancelEnabled })}
          />
        </div>
      </div>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────

export default function DefaultsClient({ schedule: initSchedule, tiers: initTiers, matrix: initMatrix, userTiers: initUserTiers, siteConfig: initSiteConfig }: Props) {
  const [activeTab,   setActiveTab]   = useState<TabKey>('schedule')
  const [schedule,    setSchedule]    = useState<DefaultSchedule>(initSchedule)
  const [tiers,       setTiers]       = useState<DefaultVipTier[]>(initTiers)
  const [matrix,      setMatrix]      = useState<MatrixRow[]>(initMatrix)
  const [userTiers,   setUserTiers]   = useState<UserTierConfig[]>(initUserTiers)
  const [siteConfig,  setSiteConfig]  = useState<SiteConfig>(initSiteConfig)
  const [saving,      setSaving]      = useState(false)
  const [saved,       setSaved]       = useState(false)
  const [error,       setError]       = useState<string | null>(null)

  const handleSave = async () => {
    setSaving(true); setError(null); setSaved(false)
    try {
      const res = await fetch('/api/admin/defaults', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule, tiers, matrix, userTiers, siteConfig }),
      })
      if (!res.ok) throw new Error()
      setSaved(true)
    } catch {
      setError('Failed to save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const TABS: { key: TabKey; label: string }[] = [
    { key: 'schedule',  label: 'Schedule template'  },
    { key: 'tiers',     label: 'Merchant VIP tiers' },
    { key: 'matrix',    label: 'Discount matrix'    },
    { key: 'userTiers', label: 'User tiers'         },
    { key: 'features',  label: 'Features'           },
  ]

  return (
    <div className="max-w-3xl">
      <h1 className="text-lg font-medium text-white mb-1">Merchant defaults</h1>
      <p className="text-sm text-gray-500 mb-6">
        Seeded to every new merchant on registration. Existing merchants are not affected.
      </p>

      <div className="flex gap-0 border border-gray-700 rounded-lg overflow-hidden w-fit mb-6 flex-wrap">
        {TABS.map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-xs font-medium transition-colors ${
              activeTab === tab.key ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'schedule'  && <ScheduleTab   schedule={schedule}     onChange={setSchedule}     />}
      {activeTab === 'tiers'     && <TiersTab       tiers={tiers}           onChange={setTiers}        />}
      {activeTab === 'matrix'    && <MatrixTab      matrix={matrix}         onChange={setMatrix}       />}
      {activeTab === 'userTiers' && <UserTiersTab   userTiers={userTiers}   onChange={setUserTiers}    />}
      {activeTab === 'features'  && <FeaturesTab    config={siteConfig}     onChange={setSiteConfig}   />}

      <SaveBar onSave={handleSave} saving={saving} saved={saved} error={error} />
    </div>
  )
}
