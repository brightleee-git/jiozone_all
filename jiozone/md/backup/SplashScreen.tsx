'use client'
// src/components/layout/SplashScreen.tsx

import { useState, useEffect, useRef } from 'react'

const EXPLODE_AT = 1000
const WHITE_AT   = 1080
const REVEAL_AT  = 1400
const WHITE_OUT  = 1420
const DONE_AT    = 1700
const FALLBACK   = 2500

export default function SplashScreen() {
  const [phase, setPhase] = useState<'running' | 'done'>('running')
  const logoRef   = useRef<HTMLDivElement>(null)
  const splashRef = useRef<HTMLDivElement>(null)
  const whiteRef  = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const resetHtmlBg = () => {
      // Remove dark bg once splash is done — prevents flash on subsequent reloads
      document.documentElement.style.backgroundColor = '#f9fafb'
    }

    const done = () => {
      document.body.style.overflow = ''
      resetHtmlBg()
      sessionStorage.setItem('jz_splash', '1')
      setPhase('done')
    }

    // Already shown — skip immediately, reset bg right away
    if (sessionStorage.getItem('jz_splash')) {
      resetHtmlBg()
      setPhase('done')
      return
    }

    // Hard fallback
    const fallback = setTimeout(done, FALLBACK)

    const logo   = logoRef.current
    const splash = splashRef.current
    const wht    = whiteRef.current

    if (!logo || !splash || !wht) return () => clearTimeout(fallback)

    document.body.style.overflow = 'hidden'
    const t: ReturnType<typeof setTimeout>[] = []

    // Phase 1 — logo fade in + grow
    requestAnimationFrame(() => requestAnimationFrame(() => {
      logo.style.transition = 'opacity 480ms ease-out, transform 520ms cubic-bezier(0.16,1,0.3,1)'
      logo.style.opacity    = '1'
      logo.style.transform  = 'scale(1.04)'
    }))

    // Phase 2 — settle
    t.push(setTimeout(() => {
      logo.style.transition = 'transform 150ms ease-in-out'
      logo.style.transform  = 'scale(1)'
    }, 520))

    // Phase 3 — EXPLODE
    t.push(setTimeout(() => {
      logo.style.transition = 'opacity 180ms ease-in, transform 220ms cubic-bezier(0.4,0,1,1)'
      logo.style.opacity    = '0'
      logo.style.transform  = 'scale(3.5)'
    }, EXPLODE_AT))

    // Phase 4 — white fades in
    t.push(setTimeout(() => {
      wht.style.transition = 'opacity 300ms ease-in-out'
      wht.style.opacity    = '1'
    }, WHITE_AT))

    // Phase 5 — remove dark
    t.push(setTimeout(() => {
      splash.style.opacity       = '0'
      splash.style.pointerEvents = 'none'
      resetHtmlBg()  // ← reset here too so no flash if user reloads mid-session
    }, REVEAL_AT))

    // Phase 6 — white lifts off
    t.push(setTimeout(() => {
      wht.style.transition = 'opacity 250ms ease-out'
      wht.style.opacity    = '0'
    }, WHITE_OUT))

    // Phase 7 — done
    t.push(setTimeout(done, DONE_AT))

    return () => {
      t.forEach(clearTimeout)
      clearTimeout(fallback)
      document.body.style.overflow = ''
    }
  }, [])

  if (phase === 'done') return null

  return (
    <>
      {/* Dark splash */}
      <div
        ref={splashRef}
        style={{
          position: 'fixed', inset: 0, zIndex: 9998,
          background: '#0f172a',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {/* Logo slot — replace img with your animation */}
        <div
          ref={logoRef}
          style={{ opacity: 0, transform: 'scale(0.7)' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/jio.png"
            alt="jio.zone"
            style={{ width: 200, height: 'auto', display: 'block' }}
          />
        </div>
      </div>

      {/* White bridge */}
      <div
        ref={whiteRef}
        style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: '#ffffff',
          opacity: 0, pointerEvents: 'none',
        }}
      />
    </>
  )
}
