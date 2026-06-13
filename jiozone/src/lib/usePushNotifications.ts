'use client'
import { useEffect } from 'react'

export function usePushNotifications(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return

    async function init() {
      const { Capacitor } = await import('@capacitor/core' as any)
      if (!Capacitor.isNativePlatform()) return
      const { PushNotifications } = await import('@capacitor/push-notifications' as any)

      const perm = await PushNotifications.requestPermissions()
      if (perm.receive !== 'granted') return

      await PushNotifications.register()

      PushNotifications.addListener('registration', async ({ value: token }: { value: string }) => {
        await fetch('/api/user/fcm-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
      })

      PushNotifications.addListener('pushNotificationReceived', (notification: any) => {
        console.log('[push] received:', notification)
      })

      PushNotifications.addListener('pushNotificationActionPerformed', (action: any) => {
        const url = action.notification.data?.url
        if (url) window.location.href = url
      })
    }

    init()
  }, [userId])
}
