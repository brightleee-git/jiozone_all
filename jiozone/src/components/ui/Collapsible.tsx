'use client'
// src/components/ui/Collapsible.tsx
// Global collapsible section with smooth slide animation.
// Usage:
//   <Collapsible title="Store Information">
//     ...content...
//   </Collapsible>

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

interface CollapsibleProps {
  title:        string
  children:     React.ReactNode
  defaultOpen?: boolean
  icon?:        React.ReactNode  // optional left icon
  badge?:       React.ReactNode  // optional right badge (before chevron)
}

export default function Collapsible({
  title,
  children,
  defaultOpen = true,
  icon,
  badge,
}: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

      {/* Header button */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <div className="flex items-center gap-2">
          {icon && <span className="text-gray-400">{icon}</span>}
          <span className="font-semibold text-gray-800 text-sm">{title}</span>
        </div>
        <div className="flex items-center gap-2">
          {badge && <span>{badge}</span>}
          <ChevronDown
            className="w-4 h-4 text-gray-400 transition-transform duration-300"
            style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
          />
        </div>
      </button>

      {/* Animated content — always in DOM, grid-template-rows trick */}
      <div
        style={{
          display:          'grid',
          gridTemplateRows: open ? '1fr' : '0fr',
          transition:       'grid-template-rows 300ms ease',
        }}
      >
        <div style={{ overflow: 'hidden' }}>
          <div className="px-5 pb-5">
            {children}
          </div>
        </div>
      </div>

    </div>
  )
}
