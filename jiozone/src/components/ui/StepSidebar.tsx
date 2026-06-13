'use client'
import Link from 'next/link'
import { Check } from 'lucide-react'
import Image from 'next/image'
import clsx from 'clsx'
import { useLang } from '@/lib/i18n/useLang'

export default function StepSidebar({ current, onNavigate, onClose, mobileFullscreen }: {
  current: number
  onNavigate?: (step: number) => void
  onClose?: () => void
  mobileFullscreen?: boolean
}) {
  const { t } = useLang()

  const steps = [
    { label: t.steps.businessInfo, sub: t.stepSub.businessInfo },
    { label: t.steps.review,       sub: t.stepSub.review       },
  ]

  return (
    <aside className="w-56 min-h-full bg-white border-r border-gray-100 flex flex-col">
      {mobileFullscreen && (
        <div className="flex items-center px-4 h-[56px] border-b border-gray-100 flex-shrink-0 md:hidden">
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-50 text-gray-500 flex-shrink-0"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M13 16l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <div className="ml-3">
            <Image src="/jio.png" alt="jio.zone" width={110} height={40} style={{ height: '40px', width: 'auto' }} priority />
          </div>
        </div>
      )}

      <div className="p-5 flex flex-col flex-1">
        <p className="text-[10px] font-semibold text-gray-400 tracking-widest uppercase mb-4">
          Registration
        </p>

        <nav className="space-y-1">
          {steps.map((step, i) => {
            const done   = i < current
            const active = i === current
            const future = i > current
            return (
              <div key={i}>
                <button
                  onClick={() => { if (!future) { onNavigate?.(i); onClose?.() } }}
                  disabled={future}
                  className={clsx(
                    'w-full flex items-start gap-2.5 py-2.5 px-2 rounded-lg text-left transition-colors',
                    active  && 'bg-blue-50',
                    !future && 'cursor-pointer hover:bg-gray-50',
                    future  && 'cursor-default opacity-40'
                  )}
                >
                  <span className={clsx(
                    'flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold mt-0.5',
                    done   && 'bg-green-100 text-green-700',
                    active && 'bg-jio-blue text-white',
                    future && 'bg-gray-100 text-gray-400',
                  )}>
                    {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                  </span>
                  <span>
                    <p className={clsx('text-sm font-medium', active ? 'text-gray-900' : 'text-gray-500')}>
                      {step.label}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{step.sub}</p>
                  </span>
                </button>
                {i < steps.length - 1 && <div className="w-px h-3 bg-gray-100 ml-5" />}
              </div>
            )
          })}
        </nav>

        {/* Spacer pushes sign-in to bottom */}
        <div className="flex-1" />

        {/* Sign in */}
        <div className="border-t border-gray-100 pt-4 mt-2">
          <p className="text-[11px] text-gray-400 mb-2 px-1">{t.noAccount?.replace('?', '') ?? 'Already have an account?'}</p>
          <Link
            href="/merchant/login"
            onClick={onClose}
            className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border border-blue-200 bg-blue-50 text-jio-blue text-sm font-medium hover:bg-blue-100 transition-colors"
          >
            {t.loginBtn}
          </Link>
        </div>
      </div>
    </aside>
  )
}
