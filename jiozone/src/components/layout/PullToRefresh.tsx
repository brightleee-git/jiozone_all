'use client'
import { useEffect, useRef } from 'react'

const THRESHOLD = 70
const MAX_PULL  = 110

export default function PullToRefresh() {
  const wrapRef  = useRef<HTMLDivElement>(null)
  const iconRef  = useRef<SVGSVGElement>(null)
  const startY   = useRef(0)
  const pulling  = useRef(false)
  const released = useRef(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const icon = iconRef.current
    if (!wrap || !icon) return

    function getScrollTop() {
      return Math.max(
        window.scrollY,
        document.documentElement.scrollTop,
        document.body.scrollTop,
      )
    }

    function setProgress(delta: number) {
      if (!wrap || !icon) return
      const progress   = Math.min(delta / THRESHOLD, 1)
      const translateY = Math.min(delta * 0.45, MAX_PULL * 0.45)
      const scale      = 0.5 + progress * 0.5
      wrap.style.opacity   = String(Math.min(progress * 1.4, 1))
      wrap.style.transform = `translateX(-50%) translateY(${translateY}px)`
      icon.style.transform = `scale(${scale}) rotate(${progress * 180}deg)`
    }

    function reset(animate = true) {
      if (!wrap || !icon) return
      if (animate) {
        wrap.style.transition = 'opacity 0.25s, transform 0.25s'
        icon.style.transition = 'transform 0.25s'
      }
      wrap.style.opacity   = '0'
      wrap.style.transform = 'translateX(-50%) translateY(0px)'
      icon.style.transform = 'scale(0.5)'
      if (animate) {
        setTimeout(() => {
          if (wrap) wrap.style.transition = ''
          if (icon) icon.style.transition = ''
        }, 260)
      }
    }

    function startSpin() {
      if (!icon) return
      icon.style.transition = 'none'
      icon.style.animation  = 'ptr-spin 0.7s linear infinite'
    }

    function onTouchStart(e: TouchEvent) {
      if (released.current) return
      if (getScrollTop() > 4) return
      startY.current  = e.touches[0].clientY
      pulling.current = true
    }

    function onTouchMove(e: TouchEvent) {
      if (!pulling.current || released.current) return
      const delta = e.touches[0].clientY - startY.current
      if (delta <= 0) {
        pulling.current = false
        reset(false)
        return
      }
      try { e.preventDefault() } catch { /* passive */ }
      setProgress(Math.min(delta, MAX_PULL))
    }

    function onTouchEnd(e: TouchEvent) {
      if (!pulling.current || released.current) return
      pulling.current = false
      const delta = e.changedTouches[0].clientY - startY.current
      if (delta >= THRESHOLD) {
        released.current = true
        setProgress(THRESHOLD)
        startSpin()
        setTimeout(() => window.location.reload(), 400)
      } else {
        reset(true)
      }
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true  })
    window.addEventListener('touchmove',  onTouchMove,  { passive: false })
    window.addEventListener('touchend',   onTouchEnd,   { passive: true  })

    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove',  onTouchMove)
      window.removeEventListener('touchend',   onTouchEnd)
    }
  }, [])

  return (
    <>
      {/* Keyframe for continuous spin after release */}
      <style>{`@keyframes ptr-spin { to { transform: rotate(360deg); } }`}</style>

      <div
        ref={wrapRef}
        style={{
          position     : 'fixed',
          top          : 14,
          left         : '50%',
          transform    : 'translateX(-50%) translateY(0px)',
          zIndex       : 10000,
          opacity      : 0,
          pointerEvents: 'none',
          width        : 44,
          height       : 44,
          borderRadius : '50%',
          background   : 'rgba(15,23,42,0.75)',
          backdropFilter: 'blur(8px)',
          display      : 'flex',
          alignItems   : 'center',
          justifyContent: 'center',
          boxShadow    : '0 2px 12px rgba(0,0,0,0.3)',
        }}
      >
        {/* jio.zone 3-colour spinner */}
        <svg
          ref={iconRef}
          viewBox="0 0 36 36"
          width="28"
          height="28"
          fill="none"
          style={{ transform: 'scale(0.5)', transformOrigin: 'center' }}
        >
          <defs>
            <linearGradient id="ptr-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%"   stopColor="#26C18E" />
              <stop offset="50%"  stopColor="#F5A623" />
              <stop offset="100%" stopColor="#3B7FE8" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle cx="18" cy="18" r="14" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
          {/* 3-colour arc — ~270° */}
          <circle
            cx="18" cy="18" r="14"
            stroke="url(#ptr-grad)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="66 22"
            strokeDashoffset="17"
          />
        </svg>
      </div>
    </>
  )
}
