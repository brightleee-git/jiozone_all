'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function DeepLinkHandler() {
  const router = useRouter()

  useEffect(() => {
    let cleanup: (() => void) | undefined

    async function init() {
      try {
        const { Capacitor } = await import('@capacitor/core')
        if (!Capacitor.isNativePlatform()) return

        const { App } = await import('@capacitor/app')
        const handle = await App.addListener('appUrlOpen', ({ url }) => {
          try {
            const { pathname, search } = new URL(url)
            router.push(pathname + search)
          } catch {
            // invalid URL — ignore
          }
        })
        cleanup = () => handle.remove()
      } catch {
        // Capacitor not available
      }
    }

    init()
    return () => cleanup?.()
  }, [router])

  return null
}
