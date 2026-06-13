'use client'
// src/components/ui/ImageLightbox.tsx

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

interface Props {
  url:     string
  onClose: () => void
}

export default function ImageLightbox({ url, onClose }: Props) {
  const [visible, setVisible]   = useState(false)  // drives enter animation
  const [exiting, setExiting]   = useState(false)  // drives exit animation

  const isPdf = url.toLowerCase().endsWith('.pdf')

  // Trigger enter animation after mount (next frame)
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Lock scroll
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  // Keyboard close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  const handleClose = () => {
    setExiting(true)
    setVisible(false)
    setTimeout(onClose, 220)
  }

  // Backdrop opacity
  const backdropOpacity = visible && !exiting ? 0.75 : 0

  // Card transform + opacity
  const cardStyle: React.CSSProperties = {
    opacity:   visible && !exiting ? 1 : 0,
    transform: visible && !exiting
      ? 'scale(1) translateY(0)'
      : 'scale(0.93) translateY(14px)',
    transition: exiting
      ? 'opacity 200ms ease-in, transform 200ms ease-in'
      : 'opacity 260ms cubic-bezier(0.16,1,0.3,1), transform 260ms cubic-bezier(0.16,1,0.3,1)',
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: `rgba(0,0,0,${backdropOpacity})`,
        transition: exiting
          ? 'background-color 200ms ease-in'
          : 'background-color 220ms ease-out',
      }}
      onClick={handleClose}
    >
      <div
        className="relative max-w-2xl w-full max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl"
        style={cardStyle}
        onClick={e => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-3 z-10 w-8 h-8 flex items-center justify-center bg-black/40 hover:bg-black/60 rounded-full text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {isPdf ? (
          <div className="p-8 text-center">
            <p className="text-sm text-gray-500 mb-4">PDF Receipt</p>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-jio-blue hover:underline font-medium text-sm"
            >
              Open PDF →
            </a>
          </div>
        ) : (
          <img
            src={url}
            alt="Receipt"
            className="w-full h-full object-contain max-h-[90vh]"
          />
        )}
      </div>
    </div>
  )
}
