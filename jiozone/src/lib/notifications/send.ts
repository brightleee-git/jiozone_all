import { prisma }    from '@/lib/prisma'
import { TEMPLATES } from './templates'
import type { NotificationEvent, NotificationTarget, NotificationData } from './types'

type Lang = 'en' | 'zh' | 'ms'

// Look up the FCM token, send the push, and clear the token if it's stale.
async function pushToTarget(
  target:    NotificationTarget,
  title:     string,
  body:      string,
  actionUrl: string | null,
  event:     string,
) {
  let fcmToken: string | null = null

  if (target.type === 'user') {
    const user = await prisma.user.findUnique({
      where:  { id: target.userId },
      select: { fcmToken: true },
    })
    fcmToken = user?.fcmToken ?? null
  } else {
    const mu = await prisma.merchantUser.findUnique({
      where:  { id: target.merchantUserId },
      select: { fcmToken: true },
    })
    fcmToken = mu?.fcmToken ?? null
  }

  if (!fcmToken) return { sent: false, reason: 'no_token' }

  try {
    const { getFirebaseAdmin } = await import('./firebase')
    const { getMessaging }     = await import('firebase-admin/messaging')

    const isUser = target.type === 'user'
    const androidChannelId = isUser ? 'user_notifications' : 'merchant_notifications'
    const iosSound         = isUser ? 'user.wav' : 'merchant.wav'

    const messaging = getMessaging(getFirebaseAdmin())
    await messaging.send({
      token: fcmToken,
      notification: { title, body },
      // data payload — available in pushNotificationActionPerformed on both platforms
      data: { actionUrl: actionUrl ?? '', event },
      android: {
        notification: {
          channelId: androidChannelId,
          priority:  'high',
        },
      },
      apns: {
        payload: {
          aps: {
            alert: { title, body },
            sound: iosSound,
            badge: 1,
          },
        },
      },
    })
    return { sent: true }
  } catch (err: any) {
    // Token expired/invalid — clear it
    if (
      err?.code === 'messaging/invalid-registration-token' ||
      err?.code === 'messaging/registration-token-not-registered' ||
      err?.code === 'messaging/invalid-argument'
    ) {
      if (target.type === 'user') {
        await prisma.user.update({ where: { id: target.userId }, data: { fcmToken: null } })
      } else {
        await prisma.merchantUser.update({ where: { id: target.merchantUserId }, data: { fcmToken: null } })
      }
    }
    console.error('[pushToTarget] FCM error:', err?.code ?? err)
    return { sent: false, reason: err?.code ?? 'fcm_error' }
  }
}

export async function sendNotification(
  target: NotificationTarget,
  event:  NotificationEvent,
  data:   NotificationData = {},
  lang:   Lang = 'en',
) {
  const tpl = TEMPLATES[event]

  const title     = tpl.title[lang]
  const body      = tpl.body[lang](data)
  const actionUrl = tpl.actionUrl?.(data) ?? null

  // 1. Save to DB
  try {
    await prisma.notification.create({
      data: {
        type:      event,
        titleEn:   TEMPLATES[event].title['en'],
        titleZh:   TEMPLATES[event].title['zh'],
        bodyEn:    TEMPLATES[event].body['en'](data),
        bodyZh:    TEMPLATES[event].body['zh'](data),
        actionUrl,
        ...(target.type === 'user'
          ? { userId: target.userId }
          : { merchantId: target.merchantId }
        ),
      },
    })
  } catch (e) {
    console.error('[sendNotification] DB save error:', e)
  }

  // 2. Send via FCM
  return pushToTarget(target, title, body, actionUrl, event)
}

// Free-form message composed by an admin (e.g. from the admin dashboard)
export async function sendCustomNotification(
  target:    NotificationTarget,
  title:     string,
  body:      string,
  actionUrl: string | null = null,
) {
  try {
    await prisma.notification.create({
      data: {
        type:    'ADMIN_MESSAGE',
        titleEn: title,
        titleZh: title,
        bodyEn:  body,
        bodyZh:  body,
        actionUrl,
        ...(target.type === 'user'
          ? { userId: target.userId }
          : { merchantId: target.merchantId }
        ),
      },
    })
  } catch (e) {
    console.error('[sendCustomNotification] DB save error:', e)
  }

  return pushToTarget(target, title, body, actionUrl, 'ADMIN_MESSAGE')
}

// Send to all OWNER/MANAGER users of a merchant
export async function sendMerchantNotification(
  merchantId: string,
  event:      NotificationEvent,
  data:       NotificationData = {},
) {
  const users = await prisma.merchantUser.findMany({
    where:  { merchantId, isActive: true, role: { in: ['OWNER', 'MANAGER'] } },
    select: { id: true },
  })

  await Promise.allSettled(
    users.map(u =>
      sendNotification(
        { type: 'merchantUser', merchantUserId: u.id, merchantId },
        event,
        data,
      )
    )
  )
}
