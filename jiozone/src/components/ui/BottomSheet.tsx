'use client'
// src/components/ui/BottomSheet.tsx
// Global reusable bottom sheet / modal
// - Mobile: slides up from bottom
// - Desktop: centered modal (max-w-lg)
// - Portal: renders to document.body, always full screen
// - Animation: backdrop fade + sheet slide (CSS transition, no framer-motion)

import { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

interface BottomSheetProps {
  open:       boolean
  onClose:    () => void
  title?:     string
  children:   React.ReactNode
  /** Prevent closing when clicking backdrop */
  persistent?: boolean
}

type AnimState = 'closed' | 'opening' | 'open' | 'closing'

export default function BottomSheet({
  open,
  onClose,
  title,
  children,
  persistent = false,
}: BottomSheetProps) {
  const [anim,    setAnim]    = useState<AnimState>('closed')
  const [mounted, setMounted] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Mount guard (SSR safe)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current)

    if (open) {
      setAnim('opening')
      // Next frame → trigger CSS transition
      timerRef.current = setTimeout(() => setAnim('open'), 16)
    } else {
      if (anim === 'closed') return
      setAnim('closing')
      timerRef.current = setTimeout(() => setAnim('closed'), 320)
    }

    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [open])

  // Lock body scroll when open
  useEffect(() => {
    if (anim === 'open' || anim === 'opening') {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [anim])

  const handleBackdrop = useCallback(() => {
    if (!persistent) onClose()
  }, [persistent, onClose])

  if (!mounted || anim === 'closed') return null

  const isVisible = anim === 'open' || anim === 'opening'

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-end justify-center sm:items-center">
      {/* Backdrop */}
      <div
        onClick={handleBackdrop}
        style={{
          position:   'absolute',
          inset:      0,
          background: 'rgba(0,0,0,0.55)',
          opacity:    isVisible ? 1 : 0,
          transition: 'opacity 280ms ease',
        }}
      />

      {/* Sheet */}
      <div
        style={{
          position:        'relative',
          width:           '100%',
          maxWidth:        '480px',
          maxHeight:       '92vh',
          background:      '#fff',
          borderRadius:    '24px 24px 0 0',
          display:         'flex',
          flexDirection:   'column',
          overflowY:       'auto',
          transform:       isVisible ? 'translateY(0)' : 'translateY(100%)',
          transition:      'transform 300ms cubic-bezier(0.32, 0.72, 0, 1)',
          // Desktop: round all corners
        }}
        className="sm:rounded-3xl sm:mb-0 sm:max-h-[85vh] shadow-2xl"
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-gray-200" />
        </div>

        {/* Header */}
        {title && (
          <div className="flex items-center justify-between px-5 py-3 flex-shrink-0 border-b border-gray-50">
            <h2 className="text-base font-bold text-gray-900">{title}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}
