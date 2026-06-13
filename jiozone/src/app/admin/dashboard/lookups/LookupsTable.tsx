'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import {
  DndContext, closestCenter, KeyboardSensor,
  PointerSensor, useSensor, useSensors, DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type LookupRow = {
  id: string; type: string; code: string; parentCode: string | null
  country: string; lang: string; name: string; sortOrder: number; isActive: boolean
}
type GroupedRow = {
  code: string; parentCode: string | null; sortOrder: number
  isActive: boolean; langs: Record<string, { id: string; name: string }>; isNew?: boolean
}
type LookupType = { value: string; label: string; hasParent: boolean }

const LANGS = ['en', 'zh', 'ms']

interface Props {
  lookupTypes:   LookupType[]
  parentOptions: Record<string, { code: string; name: string }[]>
}

function SortableRow({ row, rowIdx, currentType, dirty, editingCell, inputRef,
  onCellClick, onLangChange, onKeyDown, onToggleActive, onDelete, onSaveNew,
  onParentChange, onCodeChange, parents }: any) {

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: row.code || `new-${rowIdx}` })

  const style = {
    transform:  CSS.Transform.toString(transform),
    transition,
    opacity:    isDragging ? 0.5 : 1,
    position:   isDragging ? 'relative' as const : undefined,
    zIndex:     isDragging ? 999 : undefined,
    background: isDragging ? '#1f2937' : undefined,
  }

  const isEditing = (col: string) =>
    editingCell?.rowIdx === rowIdx && editingCell?.col === col

  // FIX 2: opacity applied via inline style so it works regardless of Tailwind purge
  const rowOpacity = !row.isActive && !row.isNew ? 0.35 : 1

  return (
    <tr ref={setNodeRef} style={{ ...style, opacity: isDragging ? 0.5 : rowOpacity }}
      className={`border-b border-gray-800 last:border-0 transition-opacity ${
        row.isNew ? 'bg-teal-950/20' : 'hover:bg-gray-800/30'
      }`}
    >
      <td className="px-2 py-2 w-8 text-center">
        {!row.isNew && (
          <span {...attributes} {...listeners}
            className="cursor-grab active:cursor-grabbing text-gray-600 hover:text-gray-400 select-none text-lg leading-none"
          >⠿</span>
        )}
      </td>

      <td className="px-3 py-2 w-36">
        {row.isNew
          ? <input
              // FIX 1: autoFocus on code input when new row added
              autoFocus
              className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
              placeholder="code_here" value={row.code}
              onChange={e => onCodeChange(rowIdx, e.target.value.toLowerCase().replace(/\s/g, '_'))}
              // FIX 1: no onBlur on code input — user needs to type freely
            />
          : <span className="font-mono text-xs text-gray-400">{row.code}</span>
        }
      </td>

      {currentType.hasParent && (
        <td className="px-3 py-2 w-24">
          {row.isNew
            ? <select className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white focus:outline-none"
                value={row.parentCode ?? ''} onChange={e => onParentChange(rowIdx, e.target.value)}>
                {parents.map((p: any) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
            : <span className="text-xs text-gray-500">{row.parentCode}</span>
          }
        </td>
      )}

      {LANGS.map(lang => {
        const val     = row.langs[lang]?.name ?? ''
        const id      = row.langs[lang]?.id
        const editing = isEditing(lang)
        const isDirty = id && dirty[id]?.name !== undefined
        return (
          <td key={lang} onClick={() => !row.isNew && onCellClick(rowIdx, lang)}
            className={`px-3 py-2 ${row.isNew ? '' : 'cursor-pointer'} ${isDirty ? 'bg-amber-950/20' : ''}`}>
            {editing || row.isNew
              ? <input
                  ref={editing ? inputRef : null}
                  className="w-full bg-gray-800 border border-teal-600 rounded px-2 py-1 text-sm text-white focus:outline-none"
                  value={val}
                  onChange={e => onLangChange(rowIdx, lang, e.target.value)}
                  onKeyDown={e => onKeyDown(e, rowIdx, lang)}
                  // FIX 1: only clear editingCell for existing rows, not new rows
                  onBlur={() => { if (!row.isNew) onCellClick(null, null) }}
                />
              : <span className={`text-sm ${isDirty ? 'text-amber-300' : 'text-gray-300'}`}>
                  {val || <span className="text-gray-600 italic">—</span>}
                </span>
            }
          </td>
        )
      })}

      <td className="px-3 py-2 w-16">
        <button onClick={() => onToggleActive(rowIdx)}
          className={`w-8 h-4 rounded-full transition-colors relative ${row.isActive ? 'bg-teal-500' : 'bg-gray-700'}`}>
          <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${row.isActive ? 'translate-x-4' : 'translate-x-0.5'}`} />
        </button>
      </td>

      <td className="px-2 py-2 w-10">
        {row.isNew
          ? <button onClick={() => onSaveNew(rowIdx)} className="text-xs text-teal-400 hover:text-teal-300 font-bold">✓</button>
          : <button onClick={() => onDelete(row.code)} className="text-xs text-gray-600 hover:text-red-400 transition-colors">✕</button>
        }
      </td>
    </tr>
  )
}

export default function LookupsTable({ lookupTypes, parentOptions }: Props) {
  const [activeType,   setActiveType]   = useState(lookupTypes[0].value)
  const [activeParent, setActiveParent] = useState('')
  const [rows,         setRows]         = useState<GroupedRow[]>([])
  const [loading,      setLoading]      = useState(false)
  const [dirty,        setDirty]        = useState<Record<string, any>>({})
  const [editingCell,  setEditingCell]  = useState<{ rowIdx: number; col: string } | null>(null)
  const [saving,       setSaving]       = useState(false)
  const [saveMsg,      setSaveMsg]      = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const currentType = lookupTypes.find(t => t.value === activeType)!
  const parents     = parentOptions[activeType] ?? []
  const dirtyCount  = Object.keys(dirty).length

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const load = useCallback(async () => {
    setLoading(true); setDirty({}); setEditingCell(null)
    const p = new URLSearchParams({ type: activeType, country: 'MY' })
    if (activeParent) p.set('parent', activeParent)
    const data: LookupRow[] = await fetch(`/api/admin/lookups?${p}`).then(r => r.json())
    const grouped: Record<string, GroupedRow> = {}
    data.forEach(row => {
      if (!grouped[row.code]) grouped[row.code] = {
        code: row.code, parentCode: row.parentCode,
        sortOrder: row.sortOrder, isActive: row.isActive, langs: {},
      }
      grouped[row.code].langs[row.lang] = { id: row.id, name: row.name }
    })
    setRows(Object.values(grouped).sort((a, b) => a.sortOrder - b.sortOrder))
    setLoading(false)
  }, [activeType, activeParent])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (currentType.hasParent && parents.length > 0) setActiveParent(parents[0].code)
  }, [activeType])
  useEffect(() => { if (editingCell) inputRef.current?.focus() }, [editingCell])

  function markDirty(id: string, field: string, value: any) {
    setDirty(prev => ({ ...prev, [id]: { ...(prev[id] ?? {}), [field]: value } }))
  }

  async function updateRowLang(rowIdx: number, lang: string, name: string) {
    const id = rows[rowIdx].langs[lang]?.id
    if (!id) {
      const row = rows[rowIdx]
      await fetch('/api/admin/lookups', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: [{ type: activeType, code: row.code,
          parentCode: row.parentCode, country: 'MY', lang, name, sortOrder: row.sortOrder }] }),
      })
      const p = new URLSearchParams({ type: activeType, country: 'MY' })
      if (activeParent) p.set('parent', activeParent)
      const data: LookupRow[] = await fetch(`/api/admin/lookups?${p}`).then(r => r.json())
      const newLang = data.find(r => r.code === row.code && r.lang === lang)
      if (newLang) {
        setRows(prev => {
          const n = [...prev]
          n[rowIdx] = { ...n[rowIdx], langs: { ...n[rowIdx].langs, [lang]: { id: newLang.id, name } } }
          return n
        })
      }
      return
    }
    setRows(prev => {
      const n = [...prev]
      n[rowIdx] = { ...n[rowIdx], langs: { ...n[rowIdx].langs, [lang]: { id, name } } }
      return n
    })
    markDirty(id, 'name', name)
  }

  // FIX 2: toggleActive also auto-saves immediately (no need to click Save)
  async function toggleActive(rowIdx: number) {
    const row    = rows[rowIdx]
    const newVal = !row.isActive
    const updates: any[] = []
    LANGS.forEach(lang => {
      const id = row.langs[lang]?.id
      if (id) updates.push({ id, isActive: newVal })
    })
    // Update local state immediately
    setRows(prev => { const n=[...prev]; n[rowIdx]={...n[rowIdx],isActive:newVal}; return n })
    // Auto-save to DB
    if (updates.length) {
      await fetch('/api/admin/lookups', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      })
      setSaveMsg(`"${row.code}" ${newVal ? 'activated' : 'deactivated'}`)
      setTimeout(() => setSaveMsg(''), 2000)
    }
  }

  async function save() {
    if (!dirtyCount) return
    setSaving(true)
    const updates = Object.entries(dirty).map(([id, fields]) => ({ id, ...fields }))
    await fetch('/api/admin/lookups', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    })
    setSaving(false); setDirty({})
    setSaveMsg(`Saved ${updates.length} change${updates.length > 1 ? 's' : ''}`)
    setTimeout(() => setSaveMsg(''), 3000)
  }

  function addRow() {
    setRows(prev => [...prev, {
      code: '', parentCode: activeParent || null,
      sortOrder: prev.length + 1, isActive: true,
      langs: { en: { id: '', name: '' }, zh: { id: '', name: '' }, ms: { id: '', name: '' } },
      isNew: true,
    }])
  }

  async function saveNewRow(rowIdx: number) {
    const row = rows[rowIdx]; if (!row.code) return
    await fetch('/api/admin/lookups', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: LANGS.map(lang => ({
        type: activeType, code: row.code, parentCode: row.parentCode,
        country: 'MY', lang, name: row.langs[lang]?.name || row.code,
        sortOrder: row.sortOrder, isActive: true,
      })) }),
    })
    const p = new URLSearchParams({ type: activeType, country: 'MY' })
    if (activeParent) p.set('parent', activeParent)
    const data: LookupRow[] = await fetch(`/api/admin/lookups?${p}`).then(r => r.json())
    setRows(prev => prev.map((r, i) => {
      if (i !== rowIdx) return r
      const newLangs = { ...r.langs }
      data.filter(d => d.code === row.code).forEach(d => {
        newLangs[d.lang] = { id: d.id, name: d.name }
      })
      return { ...r, isNew: false, langs: newLangs }
    }))
  }

  async function deleteRow(code: string) {
    if (!confirm(`Delete all entries for "${code}"?`)) return
    await fetch('/api/admin/lookups', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: activeType, code, country: 'MY' }),
    })
    setRows(prev => prev.filter(r => r.code !== code))
    setSaveMsg(`Deleted "${code}"`); setTimeout(() => setSaveMsg(''), 2000)
  }

  function handleKeyDown(e: React.KeyboardEvent, rowIdx: number, col: string) {
    if (e.key === 'Tab') {
      e.preventDefault()
      const cols = [...LANGS]; const ci = cols.indexOf(col); const nextCol = cols[ci + 1]
      if (nextCol) setEditingCell({ rowIdx, col: nextCol })
      else if (rowIdx + 1 < rows.length) setEditingCell({ rowIdx: rowIdx + 1, col: cols[0] })
      else setEditingCell(null)
    } else if (e.key === 'Enter') {
      rows[rowIdx].isNew ? saveNewRow(rowIdx) : setEditingCell(null)
    } else if (e.key === 'Escape') {
      setEditingCell(null)
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = rows.findIndex(r => r.code === active.id)
    const newIdx = rows.findIndex(r => r.code === over.id)
    if (oldIdx === -1 || newIdx === -1) return
    const reordered = arrayMove(rows, oldIdx, newIdx).map((r, i) => ({ ...r, sortOrder: i + 1 }))
    setRows(reordered)
    const updates: any[] = []
    reordered.forEach((row, i) => {
      LANGS.forEach(lang => { const id = row.langs[lang]?.id; if (id) updates.push({ id, sortOrder: i + 1 }) })
    })
    if (updates.length) {
      await fetch('/api/admin/lookups', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      })
      setSaveMsg('Order saved!'); setTimeout(() => setSaveMsg(''), 2000)
    }
  }

  const sortableIds = rows.filter(r => !r.isNew).map(r => r.code)

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>

        <div className="flex gap-1.5 mb-4 flex-wrap">
          {lookupTypes.map(t => (
            <button key={t.value} onClick={() => { setActiveType(t.value); setActiveParent('') }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                activeType === t.value
                  ? 'bg-jio-teal border-jio-teal text-white'
                  : 'bg-transparent border-gray-800 text-gray-400 hover:border-gray-600 hover:text-gray-200'
              }`}>{t.label}</button>
          ))}
        </div>

        {currentType.hasParent && parents.length > 0 && (
          <div className="flex gap-1.5 mb-4 flex-wrap">
            {parents.map(p => (
              <button key={p.code} onClick={() => setActiveParent(p.code)}
                className={`px-3 py-1 rounded text-xs border transition-colors ${
                  activeParent === p.code
                    ? 'bg-gray-700 border-gray-600 text-white'
                    : 'bg-transparent border-gray-800 text-gray-500 hover:border-gray-600'
                }`}>{p.name}</button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <div className="text-xs text-gray-500">
            {loading ? 'Loading…' : `${rows.length} entries`}
            {dirtyCount > 0 && <span className="ml-2 text-amber-400">· {dirtyCount} unsaved</span>}
            {saveMsg && <span className="ml-2 text-teal-400">· {saveMsg}</span>}
          </div>
          <div className="flex gap-2">
            <button onClick={addRow}
              className="text-xs px-3 py-1.5 rounded border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white transition-colors">
              + Add row
            </button>
            <button onClick={save} disabled={dirtyCount === 0 || saving}
              className="text-xs px-3 py-1.5 rounded border transition-colors disabled:opacity-40 bg-teal-950 border-teal-900 text-teal-400 hover:bg-jio-teal hover:text-white hover:border-jio-teal">
              {saving ? 'Saving…' : `Save${dirtyCount > 0 ? ` (${dirtyCount})` : ''}`}
            </button>
          </div>
        </div>

        <div className="admin-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="w-8"></th>
                <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium w-36">Code</th>
                {currentType.hasParent && (
                  <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium w-24">Parent</th>
                )}
                <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium">EN</th>
                <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium">ZH</th>
                <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium">MS</th>
                <th className="text-left text-xs text-gray-500 uppercase tracking-wide px-3 py-3 font-medium w-16">Active</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center text-gray-600 py-12">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-gray-600 py-12">No entries</td></tr>
              ) : rows.map((row, rowIdx) => (
                <SortableRow
                  key={row.code || `new-${rowIdx}`}
                  row={row} rowIdx={rowIdx} currentType={currentType}
                  dirty={dirty} editingCell={editingCell} inputRef={inputRef}
                  parents={parents}
                  onCellClick={(ri: number|null, col: string|null) =>
                    setEditingCell(ri !== null && col !== null ? { rowIdx: ri, col } : null)}
                  onLangChange={updateRowLang}
                  onKeyDown={handleKeyDown}
                  onToggleActive={toggleActive}
                  onDelete={deleteRow}
                  onSaveNew={saveNewRow}
                  onCodeChange={(ri: number, val: string) =>
                    setRows(prev => { const n=[...prev]; n[ri]={...n[ri],code:val}; return n })}
                  onParentChange={(ri: number, val: string) =>
                    setRows(prev => { const n=[...prev]; n[ri]={...n[ri],parentCode:val}; return n })}
                />
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-gray-600 mt-3">
          ⠿ Drag to reorder (auto-saves) · Click cell to edit · Tab → · Enter confirm · Esc cancel
        </p>

      </SortableContext>
    </DndContext>
  )
}
