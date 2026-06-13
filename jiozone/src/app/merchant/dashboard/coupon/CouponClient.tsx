'use client'
// src/app/merchant/dashboard/coupon/CouponClient.tsx

import { useState } from 'react'
import { Tags, Save, Check, Loader2, AlertCircle, Info } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import Collapsible from '@/components/ui/Collapsible'
import type { ScenarioType } from '@prisma/client'
import type { CouponSettings, SchedulePreview } from './page'

// ─── Color tokens ─────────────────────────────────────────

const SCENARIO_STYLE: Record<ScenarioType, { bg: string; text: string; border: string }> = {
  PEAK:   { bg: '#EF4444', text: '#ffffff', border: '#DC2626' },
  NORMAL: { bg: '#93C5FD', text: '#1E3A5F', border: '#7DB4F7' },
  QUIET:  { bg: '#D1FAE5', text: '#166534', border: '#A7F3D0' },
  CLOSED: { bg: '#F3F4F6', text: '#9CA3AF', border: '#E5E7EB' },
}

const SCENARIO_COLOR: Record<ScenarioType, string> = {
  PEAK: '#EF4444', NORMAL: '#1D4ED8', QUIET: '#166534', CLOSED: '#9CA3AF',
}

function hourLabel(h: number) {
  if (h === 0)  return '12am'
  if (h < 12)   return `${h}am`
  if (h === 12) return '12pm'
  return `${h - 12}pm`
}

const NUM_INPUT_CLS = `px-2 py-2 text-sm rounded-xl border border-gray-200
  focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
  bg-white text-gray-800 transition-all text-center w-14`

// ─── Schedule Preview ─────────────────────────────────────

type ViewMode = 'coupon' | 'sharer' | 'platform' | 'total'

function SchedulePreviewBlock({ settings, schedule, lang }: {
  settings: CouponSettings
  schedule: SchedulePreview
  lang:     string
}) {
  const [tab,      setTab]      = useState<'weekday' | 'weekend'>('weekday')
  const [viewMode, setViewMode] = useState<ViewMode>('coupon')
  const cols = schedule[tab]

  const weekdayLabels = lang === 'zh' ? ['一','二','三','四','五'] : lang === 'ms' ? ['Isn','Sel','Rab','Kha','Jum'] : ['Mon','Tue','Wed','Thu','Fri']
  const weekendLabels = lang === 'zh' ? ['六','日','假'] : lang === 'ms' ? ['Sab','Ahd','CU'] : ['Sat','Sun','PH']
  const days = tab === 'weekday' ? weekdayLabels : weekendLabels

  const getCouponPct  = (sc: ScenarioType) => sc === 'PEAK' ? settings.peakPct   : sc === 'NORMAL' ? settings.normalPct  : sc === 'QUIET' ? settings.quietPct  : 0
  const getSharerPct  = (sc: ScenarioType) => sc === 'PEAK' ? settings.sharerPeakPct : sc === 'NORMAL' ? settings.sharerNormalPct : sc === 'QUIET' ? settings.sharerQuietPct : 0

  const getValue = (sc: ScenarioType): number => {
    if (sc === 'CLOSED') return 0
    const c = getCouponPct(sc), s = getSharerPct(sc), p = settings.platformFeePct
    if (viewMode === 'coupon')   return c
    if (viewMode === 'sharer')   return s
    if (viewMode === 'platform') return p
    const net = 1 - c / 100
    return Math.round((c + net * s + net * p) * 10) / 10
  }

  const tabLabel = (ty: 'weekday' | 'weekend') =>
    ty === 'weekday'
      ? (lang === 'zh' ? '工作日' : lang === 'ms' ? 'Bekerja' : 'Weekday')
      : (lang === 'zh' ? '周末/假期' : lang === 'ms' ? 'Hujung minggu' : 'Weekend & PH')

  const viewModes: { key: ViewMode; label: string; color: string }[] = [
    { key: 'coupon',   label: lang === 'zh' ? '优惠券' : 'Coupon',   color: '#1D4ED8' },
    { key: 'sharer',   label: lang === 'zh' ? '分享者' : 'Sharer',   color: '#166534' },
    { key: 'platform', label: lang === 'zh' ? '平台费' : 'Platform', color: '#6B7280' },
    { key: 'total',    label: lang === 'zh' ? '合计' : 'Total',    color: '#1F2937' },
  ]

  return (
    <div>
      {/* Row 1: Weekday/Weekend tab + color legend */}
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
        <div className="flex gap-3 flex-wrap">
          {(['PEAK','NORMAL','QUIET','CLOSED'] as ScenarioType[]).map(sc => (
            <div key={sc} className="flex items-center gap-1.5 text-xs text-gray-600">
              <div
                className="w-3 h-3 rounded-sm flex-shrink-0"
                style={{
                  background: SCENARIO_STYLE[sc].bg,
                  border: sc === 'CLOSED' ? '1.5px solid #D1D5DB' : 'none',
                }}
              />
              {sc === 'PEAK' ? 'Peak' : sc === 'NORMAL' ? 'Normal' : sc === 'QUIET' ? 'Quiet' : 'Closed'}
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: View mode pills */}
      <div className="flex items-center gap-1.5 mb-3 flex-wrap">
        {viewModes.map(({ key, label, color }) => (
          <button key={key} onClick={() => setViewMode(key)}
            className={`px-2.5 py-1 rounded-full border text-xs font-medium transition-colors ${
              viewMode === key
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* Grid */}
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
                <td className="h-[24px] px-1.5 text-right text-[9px] text-gray-400 bg-gray-50 border-r border-gray-100 whitespace-nowrap align-middle">
                  {hourLabel(h)}
                </td>
                {cols.map((_, ci) => {
                  const sc  = cols[ci][h]
                  const val = getValue(sc)
                  const c   = getCouponPct(sc), s = getSharerPct(sc), p = settings.platformFeePct
                  const tip = sc === 'CLOSED' ? 'Closed'
                    : `Coupon ${c}% · Sharer ${s}% · Platform ${p}% = ${c+s+p}%`
                  return (
                    <td key={ci}
                      title={tip}
                      className="h-[24px] border border-gray-100 text-center align-middle text-[9px] font-bold cursor-default select-none"
                      style={{ background: SCENARIO_STYLE[sc].bg, color: SCENARIO_STYLE[sc].text }}
                    >
                      {sc !== 'CLOSED' && val > 0 ? `${val}%` : sc !== 'CLOSED' ? '—' : ''}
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

// ─── Props ────────────────────────────────────────────────

interface Props {
  merchantId: string
  settings:   CouponSettings
  schedule:   SchedulePreview
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

// ─── Main ─────────────────────────────────────────────────

export default function CouponClient({ merchantId, settings: init, schedule }: Props) {
  const { t, lang } = useLang()

  const [settings,  setSettings]  = useState<CouponSettings>(init)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')

  const update = (field: keyof CouponSettings, val: number) =>
    setSettings(prev => ({ ...prev, [field]: Math.min(100, Math.max(0, val)) }))

  const handleSave = async () => {
    setSaveState('saving'); setSaveError('')
    try {
      const res = await fetch('/api/merchants/dashboard/coupon', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          peakPct:         settings.peakPct,
          normalPct:       settings.normalPct,
          quietPct:        settings.quietPct,
          sharerPeakPct:   settings.sharerPeakPct,
          sharerNormalPct: settings.sharerNormalPct,
          sharerQuietPct:  settings.sharerQuietPct,
        }),
      })
      if (!res.ok) throw new Error()
      setSaveState('saved')
      setTimeout(() => setSaveState('idle'), 3000)
    } catch {
      setSaveState('error')
      setSaveError(t.saveError)
    }
  }

  const lbl = (en: string, zh: string, ms: string) =>
    lang === 'zh' ? zh : lang === 'ms' ? ms : en

  const scenarios = [
    { key: 'PEAK'   as ScenarioType, label: 'Peak',   couponField: 'peakPct'   as const, sharerField: 'sharerPeakPct'   as const },
    { key: 'NORMAL' as ScenarioType, label: 'Normal', couponField: 'normalPct' as const, sharerField: 'sharerNormalPct' as const },
    { key: 'QUIET'  as ScenarioType, label: 'Quiet',  couponField: 'quietPct'  as const, sharerField: 'sharerQuietPct'  as const },
  ]

  return (
    <div className="max-w-2xl pb-24">

      {/* Title */}
      <div className="flex items-center gap-2.5 mb-1">
        <Tags className="w-5 h-5 text-gray-400" />
        <h1 className="text-lg font-semibold text-gray-900">{t.couponTitle}</h1>
      </div>
      <p className="text-sm text-gray-500 mb-6 ml-7">{t.couponSub}</p>

      {/* ── Rates ── */}
      <Collapsible title={lbl('Discount & commission rates', '折扣与佣金设定', 'Kadar diskaun & komisen')} defaultOpen>

        {settings.platformFeePct > 1 && (
          <div className="flex items-start gap-2 mb-4 p-3 bg-blue-50 border border-blue-100 rounded-xl">
            <Info className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-blue-600">
              {lbl(
                `Platform fee is ${settings.platformFeePct}%. Upgrade to PRO plan to reduce it to 1%.`,
                `平台费为 ${settings.platformFeePct}%。升级 PRO 方案可降至 1%。`,
                `Yuran platform ialah ${settings.platformFeePct}%. Naik taraf ke PRO untuk 1%.`
              )}
            </p>
          </div>
        )}

        {/* TRUE TABLE — sticky header + sticky left col */}
        <div className="rounded-xl border border-gray-200 overflow-auto">
          <table className="w-full border-collapse" style={{ minWidth: 380 }}>
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="sticky top-0 left-0 z-20 bg-gray-50 text-left text-[11px] font-medium text-gray-500 px-4 py-2.5 w-24 border-r border-gray-200">
                  {lbl('Scenario','时段','Senario')}
                </th>
                <th className="sticky top-0 z-10 bg-gray-50 text-center text-[11px] font-semibold px-3 py-2.5" style={{ color: '#1D4ED8' }}>
                  {lbl('Coupon','优惠券','Kupon')}
                </th>
                <th className="sticky top-0 z-10 bg-gray-50 text-center text-[11px] font-semibold px-3 py-2.5" style={{ color: '#166534' }}>
                  {lbl('Sharer','分享者','Penyebar')}
                </th>
                <th className="sticky top-0 z-10 bg-gray-50 text-center text-[11px] font-semibold text-gray-400 px-3 py-2.5">
                  {lbl('Platform','平台','Platform')}
                </th>
                <th className="sticky top-0 z-10 bg-gray-50 text-center text-[11px] text-gray-400 px-4 py-2.5">
                  {lbl('Total','合计','Jumlah')}
                </th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map(({ key, label, couponField, sharerField }) => {
                const coupon   = settings[couponField]
                const sharer   = settings[sharerField]
                const platform = settings.platformFeePct
                const net      = 1 - coupon / 100
                const totalCost = coupon + (net * sharer) + (net * platform)
                const total     = Math.round(totalCost * 10) / 10
                return (
                  <tr key={key} className="border-b border-gray-100 last:border-0">
                    {/* Scenario — sticky left */}
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-gray-100">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                          style={{ background: SCENARIO_STYLE[key].bg }} />
                        <span className="text-xs font-medium text-gray-700">{label}</span>
                      </div>
                    </td>
                    {/* Coupon input */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1 justify-center">
                        <input type="number" min={0} max={100} value={coupon}
                          onChange={e => update(couponField, Number(e.target.value))}
                          className={NUM_INPUT_CLS} />
                        <span className="text-xs text-gray-400">%</span>
                      </div>
                    </td>
                    {/* Sharer input */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1 justify-center">
                        <input type="number" min={0} max={100} value={sharer}
                          onChange={e => update(sharerField, Number(e.target.value))}
                          className={NUM_INPUT_CLS} />
                        <span className="text-xs text-gray-400">%</span>
                      </div>
                    </td>
                    {/* Platform read-only */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1 justify-center">
                        <div className="w-14 px-2 py-2 text-sm rounded-xl border border-gray-200 bg-gray-100 text-gray-400 text-center cursor-not-allowed">
                          {platform}
                        </div>
                        <span className="text-xs text-gray-400">%</span>
                      </div>
                    </td>
                    {/* Total */}
                    <td className="px-4 py-3 text-center">
                      <span className="text-sm font-bold text-gray-800">{total}%</span>
                      <div className="text-[10px] text-gray-400 mt-0.5">net {Math.round((100 - total) * 10) / 10}%</div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Collapsible>

      {/* ── Schedule ── */}
      <Collapsible title={lbl('Schedule', '周历', 'Jadual')} defaultOpen>
        <p className="text-xs text-gray-400 mb-3">
          {lbl(
            'Cells show coupon discount %. Hover for full breakdown.',
            '格子显示优惠券折扣%，悬停查看完整费用明细。',
            'Sel menunjukkan % diskaun kupon. Hover untuk butiran penuh.'
          )}
        </p>
        <SchedulePreviewBlock settings={settings} schedule={schedule} lang={lang} />
      </Collapsible>

      {/* ── Fixed save bar ── */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="text-xs">
            {saveState === 'error'  && <span className="flex items-center gap-1.5 text-red-500"><AlertCircle className="w-3.5 h-3.5" />{saveError}</span>}
            {saveState === 'saved'  && <span className="flex items-center gap-1.5 text-green-600"><Check className="w-3.5 h-3.5" />{lbl('Saved successfully','保存成功','Berjaya disimpan')}</span>}
            {saveState === 'saving' && <span className="flex items-center gap-1.5 text-gray-500"><Loader2 className="w-3.5 h-3.5 animate-spin" />{lbl('Saving…','保存中…','Menyimpan…')}</span>}
          </div>
          <button onClick={handleSave} disabled={saveState === 'saving'}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold
              bg-blue-600 text-white hover:bg-blue-700 active:scale-95
              disabled:opacity-50 disabled:cursor-not-allowed transition-all ml-auto">
            {saveState === 'saving' ? <><Loader2 className="w-4 h-4 animate-spin" /> {lbl('Saving…','保存中…','Menyimpan…')}</>
            : saveState === 'saved'  ? <><Check className="w-4 h-4" /> {lbl('Saved','已保存','Disimpan')}</>
            : <><Save className="w-4 h-4" /> {t.saveChanges}</>}
          </button>
        </div>
      </div>
    </div>
  )
}
