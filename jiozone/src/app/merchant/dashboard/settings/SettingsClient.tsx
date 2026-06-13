'use client'
// src/app/merchant/dashboard/settings/SettingsClient.tsx

import { useState, useRef, useCallback } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  Camera, ImagePlus, Trash2, GripVertical,
  Save, Check, Loader2, AlertCircle, ExternalLink,
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Collapsible from '@/components/ui/Collapsible'
import { useLang } from '@/lib/i18n/useLang'

// ─── Types ────────────────────────────────────────────────

interface GalleryPhoto { id: string; url: string; order: number }

interface MerchantSettings {
  id:             string
  slug:           string
  storeName:      string
  storeNameZh:    string
  storeNameMs:    string
  subCategory:    string
  contactNumber:  string
  whatsappNumber: string
  descriptionEn:  string
  descriptionZh:  string
  descriptionMs:  string
  businessHours:  string
  halalStatus:    string
  logoUrl:        string | null
  logoId:         string | null
  bannerUrl:      string | null
  bannerId:       string | null
  galleryPhotos:  GalleryPhoto[]
}

interface Props { merchant: MerchantSettings }

// ─── Sortable Gallery Item ─────────────────────────────────

function SortableGalleryItem({
  photo,
  onDelete,
}: {
  photo:    GalleryPhoto
  onDelete: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: photo.id })

  const style = {
    transform:  CSS.Transform.toString(transform),
    transition,
    opacity:    isDragging ? 0.5 : 1,
    zIndex:     isDragging ? 10 : undefined,
  }

  return (
    <div ref={setNodeRef} style={style} className="relative group aspect-square">
      <div className="w-full h-full rounded-xl overflow-hidden bg-gray-100 border border-gray-200">
        <Image src={photo.url} alt="Gallery" fill className="object-cover" sizes="150px" />
      </div>

      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="absolute top-1.5 left-1.5 p-1 bg-black/40 rounded-lg
          opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none"
      >
        <GripVertical className="w-3.5 h-3.5 text-white" />
      </button>

      {/* Delete */}
      <button
        onClick={() => onDelete(photo.id)}
        className="absolute top-1.5 right-1.5 p-1 bg-black/40 rounded-lg
          opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/80"
      >
        <Trash2 className="w-3.5 h-3.5 text-white" />
      </button>
    </div>
  )
}


// ─── Text field ───────────────────────────────────────────

function Field({
  label, value, onChange, placeholder, textarea, rows, hint,
}: {
  label:       string
  value:       string
  onChange:    (v: string) => void
  placeholder?: string
  textarea?:   boolean
  rows?:       number
  hint?:       string
}) {
  const base = `w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200
    focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
    bg-white text-gray-800 placeholder-gray-400 transition-all`

  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
      {textarea ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows ?? 3}
          className={`${base} resize-none`}
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={base}
        />
      )}
      {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
    </div>
  )
}

// ─── Save button state ────────────────────────────────────

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

// ─── Main Component ───────────────────────────────────────

export default function SettingsClient({ merchant }: Props) {
  const { t } = useLang()
  const router = useRouter()

  // ── Photo states ──
  const [logoUrl,   setLogoUrl]   = useState<string | null>(merchant.logoUrl)
  const [bannerUrl, setBannerUrl] = useState<string | null>(merchant.bannerUrl)
  const [gallery,   setGallery]   = useState<GalleryPhoto[]>(merchant.galleryPhotos)
  const [uploading, setUploading] = useState<Record<string, boolean>>({})

  // ── Form states ──
  const [storeName,      setStoreName]      = useState(merchant.storeName)
  const [storeNameZh,    setStoreNameZh]    = useState(merchant.storeNameZh)
  const [storeNameMs,    setStoreNameMs]    = useState(merchant.storeNameMs)
  const [subCategory,    setSubCategory]    = useState(merchant.subCategory)
  const [contactNumber,  setContactNumber]  = useState(merchant.contactNumber)
  const [whatsappNumber, setWhatsappNumber] = useState(merchant.whatsappNumber)
  const [descriptionEn,  setDescriptionEn]  = useState(merchant.descriptionEn)
  const [descriptionZh,  setDescriptionZh]  = useState(merchant.descriptionZh)
  const [descriptionMs,  setDescriptionMs]  = useState(merchant.descriptionMs)
  const [businessHours,  setBusinessHours]  = useState(merchant.businessHours)

  const [saveState,  setSaveState]  = useState<SaveState>('idle')
  const [saveError,  setSaveError]  = useState('')
  const [orderDirty, setOrderDirty] = useState(false)

  // ── File input refs ──
  const logoRef    = useRef<HTMLInputElement>(null)
  const bannerRef  = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  // ── DnD sensors (pointer + touch for mobile) ──
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 200, tolerance: 5 } }),
  )

  // ── Upload helper ──
  const uploadPhoto = useCallback(async (file: File, type: string) => {
    const key = `${type}-${Date.now()}`
    setUploading(u => ({ ...u, [key]: true }))
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('type', type)
      const res  = await fetch('/api/upload', { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Upload failed')
      return data.url as string
    } finally {
      setUploading(u => { const n = { ...u }; delete n[key]; return n })
    }
  }, [])

  // ── Logo upload ──
  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    // Optimistic preview
    const preview = URL.createObjectURL(file)
    setLogoUrl(preview)
    try {
      const url = await uploadPhoto(file, 'LOGO')
      setLogoUrl(url)
    } catch {
      setLogoUrl(merchant.logoUrl) // revert
    }
    e.target.value = ''
  }

  // ── Banner upload ──
  const handleBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const preview = URL.createObjectURL(file)
    setBannerUrl(preview)
    try {
      const url = await uploadPhoto(file, 'BANNER')
      setBannerUrl(url)
    } catch {
      setBannerUrl(merchant.bannerUrl)
    }
    e.target.value = ''
  }

  // ── Gallery upload (multiple) ──
  const handleGalleryChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return
    for (const file of files) {
      try {
        const url = await uploadPhoto(file, 'GALLERY')
        // Add to local gallery list with temp id, will refresh on save
        setGallery(g => [...g, { id: `new-${Date.now()}-${Math.random()}`, url, order: g.length }])
        setOrderDirty(true)
      } catch { /* skip failed */ }
    }
    e.target.value = ''
  }

  // ── Gallery delete ──
  const handleGalleryDelete = async (id: string) => {
    setGallery(g => g.filter(p => p.id !== id))
    setOrderDirty(true)
    if (!id.startsWith('new-')) {
      await fetch('/api/merchants/photos', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ photoId: id }),
      })
    }
  }

  // ── Gallery drag end ──
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setGallery(g => {
      const oldIndex = g.findIndex(p => p.id === active.id)
      const newIndex = g.findIndex(p => p.id === over.id)
      return arrayMove(g, oldIndex, newIndex)
    })
    setOrderDirty(true)
  }

  // ── Save gallery order ──
  const saveGalleryOrder = async () => {
    const ids = gallery.filter(p => !p.id.startsWith('new-')).map(p => p.id)
    if (!ids.length) return
    await fetch('/api/merchants/photos/reorder', {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ ids }),
    })
    setOrderDirty(false)
  }

  // ── Save info ──
  const handleSave = async () => {
    setSaveState('saving')
    setSaveError('')
    try {
      if (orderDirty) await saveGalleryOrder()

      const res = await fetch('/api/merchants/settings', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          storeName,
          storeNameZh:    storeNameZh    || null,
          storeNameMs:    storeNameMs    || null,
          subCategory:    subCategory    || null,
          contactNumber,
          whatsappNumber: whatsappNumber || null,
          descriptionEn:  descriptionEn  || null,
          descriptionZh:  descriptionZh  || null,
          descriptionMs:  descriptionMs  || null,
          businessHours:  businessHours  || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Save failed')

      setSaveState('saved')
      router.refresh()
      setTimeout(() => setSaveState('idle'), 2500)
    } catch (err: any) {
      setSaveState('error')
      setSaveError(err.message ?? 'Something went wrong')
    }
  }

  const isUploading = Object.keys(uploading).length > 0

  // ─────────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-24">

      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Store Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your store profile and photos</p>
      </div>

      {/* ── Photos ── */}
      <Collapsible title="Photos">

        {/* Logo */}
        <div className="mb-5">
          <p className="text-xs font-medium text-gray-500 mb-2">Logo <span className="text-gray-400 font-normal">(400 × 400)</span></p>
          <div className="flex items-center gap-4">
            <button
              onClick={() => logoRef.current?.click()}
              className="relative w-20 h-20 rounded-2xl overflow-hidden border-2 border-dashed border-gray-200
                hover:border-blue-400 transition-colors group flex-shrink-0 bg-gray-50"
            >
              {logoUrl ? (
                <Image src={logoUrl} alt="Logo" fill className="object-cover" sizes="80px" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Camera className="w-6 h-6 text-gray-300 group-hover:text-blue-400 transition-colors" />
                </div>
              )}
              {uploading['LOGO-'] !== undefined && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <Camera className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </button>
            <div className="text-xs text-gray-400 leading-relaxed">
              Click to upload logo<br />
              Square image recommended<br />
              JPG, PNG, WebP — max 20MB
            </div>
          </div>
          <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
        </div>

        {/* Banner */}
        <div className="mb-5">
          <p className="text-xs font-medium text-gray-500 mb-2">Banner <span className="text-gray-400 font-normal">(1200 × 400)</span></p>
          <button
            onClick={() => bannerRef.current?.click()}
            className="relative w-full h-28 rounded-2xl overflow-hidden border-2 border-dashed border-gray-200
              hover:border-blue-400 transition-colors group bg-gray-50"
          >
            {bannerUrl ? (
              <Image src={bannerUrl} alt="Banner" fill className="object-cover" sizes="600px" />
            ) : (
              <div className="w-full h-full flex items-center justify-center gap-2 text-gray-300 group-hover:text-blue-400 transition-colors">
                <ImagePlus className="w-5 h-5" />
                <span className="text-sm">Upload banner photo</span>
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
              <Camera className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </button>
          <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={handleBannerChange} />
        </div>

        {/* Gallery */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-gray-500">
              Gallery <span className="text-gray-400 font-normal">({gallery.length} photos · drag to reorder)</span>
            </p>
            <button
              onClick={() => galleryRef.current?.click()}
              className="flex items-center gap-1.5 text-xs font-medium text-blue-600
                hover:text-blue-700 transition-colors px-2.5 py-1 rounded-lg hover:bg-blue-50"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Add Photos
            </button>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={gallery.map(p => p.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 gap-2">
                {gallery.map(photo => (
                  <SortableGalleryItem key={photo.id} photo={photo} onDelete={handleGalleryDelete} />
                ))}

                {/* Add more placeholder */}
                <button
                  onClick={() => galleryRef.current?.click()}
                  className="aspect-square rounded-xl border-2 border-dashed border-gray-200
                    hover:border-blue-400 hover:bg-blue-50 transition-colors
                    flex items-center justify-center group"
                >
                  <ImagePlus className="w-5 h-5 text-gray-300 group-hover:text-blue-400 transition-colors" />
                </button>
              </div>
            </SortableContext>
          </DndContext>

          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleGalleryChange}
          />

          {isUploading && (
            <div className="flex items-center gap-2 mt-3 text-xs text-blue-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Uploading...
            </div>
          )}
        </div>
      </Collapsible>

      {/* ── Store Info ── */}
      <Collapsible title="Store Information">
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Store Name (EN)" value={storeName}   onChange={setStoreName}   placeholder="My Store" />
            <Field label="Store Name (中文)" value={storeNameZh} onChange={setStoreNameZh} placeholder="我的店" />
            <Field label="Store Name (BM)"  value={storeNameMs} onChange={setStoreNameMs} placeholder="Kedai Saya" />
          </div>
          <Field label="Sub-category" value={subCategory} onChange={setSubCategory}
            placeholder="e.g. Nasi Lemak, Coffee Shop, Clothing..." />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Contact Number"  value={contactNumber}  onChange={setContactNumber}  placeholder="601X-XXX XXXX" />
            <Field label="WhatsApp Number" value={whatsappNumber} onChange={setWhatsappNumber} placeholder="601X-XXX XXXX"
              hint="Leave blank to use contact number" />
          </div>
        </div>
      </Collapsible>

      {/* ── Description ── */}
      <Collapsible title="Description" defaultOpen={false}>
        <div className="space-y-4">
          <Field label="Description (EN)" value={descriptionEn} onChange={setDescriptionEn}
            placeholder="Tell customers about your store..." textarea rows={4} />
          <Field label="Description (中文)" value={descriptionZh} onChange={setDescriptionZh}
            placeholder="介绍您的店铺..." textarea rows={4} />
          <Field label="Description (BM)" value={descriptionMs} onChange={setDescriptionMs}
            placeholder="Ceritakan tentang kedai anda..." textarea rows={4} />
        </div>
      </Collapsible>

      {/* ── Business Hours ── */}
      <Collapsible title="Business Hours" defaultOpen={false}>
        <Field
          label="Operating Hours"
          value={businessHours}
          onChange={setBusinessHours}
          placeholder={`Mon–Fri: 9am – 10pm\nSat–Sun: 10am – 11pm\nClosed on public holidays`}
          textarea
          rows={5}
          hint="Each line will be shown as-is on your store page"
        />
      </Collapsible>

      {/* ── Store URL ── */}
      <Collapsible title="Store URL" defaultOpen={false}>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Your Store Link</label>
          <a
            href={`/${merchant.slug}`}
            className="flex items-center gap-0 border border-gray-200 rounded-xl overflow-hidden bg-gray-50 hover:border-jio-blue group transition-colors"
          >
            <span className="px-3 py-2.5 text-sm text-gray-400 bg-gray-100 border-r border-gray-200 flex-shrink-0 group-hover:bg-blue-50 group-hover:text-jio-blue transition-colors">
              jio.zone/
            </span>
            <span className="px-3 py-2.5 text-sm text-gray-700 font-medium flex-1">{merchant.slug}</span>
            <span className="px-3 py-2.5 text-gray-400 group-hover:text-jio-blue transition-colors">
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>
          <p className="text-[11px] text-gray-400 mt-1.5">
            Slug customization coming soon. Contact support to change.
          </p>
        </div>
      </Collapsible>

      {/* ── Save bar ── */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-100 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          {saveState === 'error' && (
            <div className="flex items-center gap-1.5 text-xs text-red-500">
              <AlertCircle className="w-3.5 h-3.5" />
              {saveError}
            </div>
          )}
          {saveState === 'saved' && (
            <div className="flex items-center gap-1.5 text-xs text-green-600">
              <Check className="w-3.5 h-3.5" />
              Saved successfully
            </div>
          )}
          {saveState === 'idle' && <div />}
          {saveState === 'saving' && (
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving...
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={saveState === 'saving' || isUploading}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold
              bg-blue-600 text-white hover:bg-blue-700 active:scale-95
              disabled:opacity-50 disabled:cursor-not-allowed transition-all ml-auto"
          >
            {saveState === 'saving' ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
            ) : saveState === 'saved' ? (
              <><Check className="w-4 h-4" /> Saved</>
            ) : (
              <><Save className="w-4 h-4" /> Save Changes</>
            )}
          </button>
        </div>
      </div>

    </div>
  )
}
