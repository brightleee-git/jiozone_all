// src/app/admin/dashboard/notifications/page.tsx
// Session already validated by layout.tsx — no header needed here

import NotificationsSender from './NotificationsSender'

export default function AdminNotificationsPage() {
  return (
    <div>
      <h1 className="text-lg font-medium text-white mb-1">Send Notification</h1>
      <p className="text-sm text-gray-500 mb-6">
        Push a custom message to users or merchant staff with a registered device.
      </p>
      <NotificationsSender />
    </div>
  )
}
