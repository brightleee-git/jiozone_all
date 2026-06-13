'use client'
import { useState, useEffect, useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import type { LangKey } from '@/lib/i18n/translations'

const LANGS: { key: LangKey; label: string; full: string }[] = [
  { key: 'en', label: 'EN',  full: 'English' },
  { key: 'zh', label: '中文', full: '中文'    },
  { key: 'ms', label: 'BM',  full: 'BM'      },
]

interface Props {
  onMenuClick?: () => void
  menuOpen?:    boolean
  showBell?:    boolean   // show notification bell (dashboard only)
  merchantId?:  string    // if provided, syncs lang to DB on change
}

export default function Topbar({ onMenuClick, menuOpen, showBell, merchantId }: Props) {
  const { lang, setLang, t } = useLang()
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const currentLang = LANGS.find(l => l.key === lang) ?? LANGS[0]

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleLangSelect = async (key: LangKey) => {
    setLang(key)
    setDropdownOpen(false)

    // Sync to DB if logged in
    if (merchantId) {
      await fetch('/api/merchants/lang', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ lang: key }),
      })
    }
  }

  return (
    <header className="sticky top-0 bg-white z-20 flex-shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="px-4 md:px-6 h-[44px] flex items-center gap-3">

        {/* Mobile hamburger */}
        {onMenuClick && (
          <button
            onClick={onMenuClick}
            className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-[5px] flex-shrink-0 rounded-lg hover:bg-gray-50 transition-colors"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            <span className="w-5 h-[1.5px] bg-gray-400 rounded-full block" />
            <span className="w-5 h-[1.5px] bg-gray-400 rounded-full block" />
            <span className="w-5 h-[1.5px] bg-gray-400 rounded-full block" />
          </button>
        )}

        {/* Right side */}
        <div className="ml-auto flex items-center gap-2">

          {/* Language dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setDropdownOpen(o => !o)}
              className="flex items-center gap-1 text-[12px] font-medium px-2.5 py-1.5 rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
            >
              {currentLang.label}
              <ChevronDown
                className="w-3 h-3 text-gray-400 transition-transform duration-200"
                style={{ transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
              />
            </button>

            <div
              className="absolute right-0 top-full mt-1.5 bg-white border border-gray-100 rounded-xl shadow-lg overflow-hidden"
              style={{
                minWidth:      110,
                opacity:       dropdownOpen ? 1 : 0,
                transform:     dropdownOpen ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(-6px)',
                pointerEvents: dropdownOpen ? 'auto' : 'none',
                transition:    'opacity 180ms ease, transform 180ms ease',
              }}
            >
              {LANGS.map(l => (
                <button
                  key={l.key}
                  onClick={() => handleLangSelect(l.key)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors ${
                    lang === l.key
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <span>{l.full}</span>
                  {lang === l.key && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Notification bell — dashboard only */}
          {showBell && (
            <button className="relative w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors">
              <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
                <path d="M7.5 2a4.5 4.5 0 0 1 4.5 4.5v2.5l1 1.5H2l1-1.5V6.5A4.5 4.5 0 0 1 7.5 2Z" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M6 12.5a1.5 1.5 0 0 0 3 0" stroke="currentColor" strokeWidth="1.2"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Gradient bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-[3px]"
        style={{
          background: 'linear-gradient(to right, #26C18E 0%, #26C18E 28%, #F5A623 38%, #F5A623 50%, #3B7FE8 62%, #3B7FE8 100%)',
        }}
      />
    </header>
  )
}
