'use client'
import { signOut } from 'next-auth/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard, CreditCard, QrCode,
  BarChart2, Settings, LogOut,
  AlertTriangle, X, CalendarDays,
  Tags, Users, UserCircle,
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import Topbar from '@/components/layout/Topbar'

export interface ShellMerchant {
  merchantId:     string
  merchantUserId: string
  merchantRole:   string   // OWNER | MANAGER | CASHIER
  storeName:      string
  status:         string
  creditBalance:  number
  lowCreditAlert: number
  logoUrl:        string | null
}

interface Props {
  merchant: ShellMerchant
  children: React.ReactNode
}

// Register FCM token when running inside Capacitor merchant app
async function registerMerchantFcmToken() {
  try {
    const { Capacitor } = await import('@capacitor/core' as any)
    if (!Capacitor.isNativePlatform()) return

    const { PushNotifications } = await import('@capacitor/push-notifications')

    const perm = await PushNotifications.requestPermissions()
    if (perm.receive !== 'granted') return

    await PushNotifications.register()

    PushNotifications.addListener('registration', async (token) => {
      try {
        await fetch('/api/merchants/fcm-token', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ token: token.value }),
        })
      } catch {}
    })

    // Navigate to actionUrl when merchant taps the notification
    PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const url = action.notification.data?.actionUrl
      if (url) window.location.href = url
    })
  } catch {}
}

export default function DashboardShell({ merchant, children }: Props) {
  const { t }    = useLang()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const isOwner   = merchant.merchantRole === 'OWNER'
  const isManager = merchant.merchantRole === 'MANAGER' || isOwner
  const isLowCredit = merchant.creditBalance < merchant.lowCreditAlert

  // Register FCM token once on mount
  useEffect(() => { registerMerchantFcmToken() }, [])

  // Close sidebar on route change
  useEffect(() => { setSidebarOpen(false) }, [pathname])

  // Lock body scroll when open
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [sidebarOpen])

  // Nav items filtered by role
  // OWNER   : all items
  // MANAGER : overview, scan, reports
  // CASHIER : overview, scan only
  const allNavItems = [
    { key: 'overview',  href: '/merchant/dashboard',          label: t.overview,       icon: LayoutDashboard, roles: ['OWNER','MANAGER','CASHIER'] },
    { key: 'credit',    href: '/merchant/dashboard/credit',   label: t.creditAndPayout, icon: CreditCard,      roles: ['OWNER'] },
    { key: 'schedule',  href: '/merchant/dashboard/schedule', label: t.scheduleTitle,  icon: CalendarDays,    roles: ['OWNER'] },
    { key: 'vip',       href: '/merchant/dashboard/vip',      label: t.vipTitle,       icon: Users,           roles: ['OWNER'] },
    { key: 'coupon',    href: '/merchant/dashboard/coupon',   label: t.couponTitle,    icon: Tags,            roles: ['OWNER'] },
    { key: 'scan',      href: '/merchant/dashboard/scan',     label: t.scanQr,         icon: QrCode,          roles: ['OWNER','MANAGER','CASHIER'] },
    { key: 'reports',   href: '/merchant/dashboard/reports',  label: t.reports,        icon: BarChart2,       roles: ['OWNER','MANAGER'] },
    { key: 'settings',  href: '/merchant/dashboard/settings', label: t.storeSettings,  icon: Settings,        roles: ['OWNER'] },
    { key: 'account',   href: '/merchant/dashboard/account',  label: 'Account',        icon: UserCircle,      roles: ['OWNER','MANAGER','CASHIER'] },
  ]

  const navItems = allNavItems.filter(item =>
    item.roles.includes(merchant.merchantRole)
  )

  const statusBadge = {
    PENDING:   { label: t.pendingReview, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    ACTIVE:    { label: t.active,        cls: 'bg-green-50 text-green-700 border-green-200' },
    SUSPENDED: { label: t.suspended,     cls: 'bg-red-50 text-red-700 border-red-200'       },
    REJECTED:  { label: 'Rejected',      cls: 'bg-gray-100 text-gray-500 border-gray-200'   },
  }[merchant.status] ?? { label: merchant.status, cls: 'bg-gray-100 text-gray-600 border-gray-200' }

  const StoreCard = () => (
    <div className="flex items-center gap-3 pb-4 mb-4 border-b border-dashed border-gray-700">
      {merchant.logoUrl ? (
        <img src={merchant.logoUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
      ) : (
        <div className="w-10 h-10 rounded-lg bg-jio-blue flex items-center justify-center flex-shrink-0">
          <span className="text-white font-bold text-sm">{merchant.storeName[0]}</span>
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{merchant.storeName}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${statusBadge.cls}`}>
            {statusBadge.label}
          </span>
          {/* Role badge — only show for non-owner so owner doesn't see redundant info */}
          {!isOwner && (
            <span className="text-[10px] px-1.5 py-0.5 rounded border font-medium bg-purple-50 text-purple-700 border-purple-200 capitalize">
              {merchant.merchantRole.toLowerCase()}
            </span>
          )}
        </div>
      </div>
    </div>
  )

  const NavList = () => (
    <>
      <nav className="space-y-0.5 flex-1">
        {navItems.map(item => {
          const isActive = item.href === '/merchant/dashboard'
            ? pathname === '/merchant/dashboard'
            : pathname.startsWith(item.href)
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive ? 'bg-blue-50 text-jio-blue font-medium' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-gray-100 pt-3 mt-3">
        <button
          onClick={() => signOut({ callbackUrl: '/merchant/login' })}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {t.logout}
        </button>
      </div>
    </>
  )

  return (
    <div className="theme-dark min-h-screen flex flex-col bg-gray-950 text-white overflow-x-clip">

      {/* Mobile sidebar — fixed, slides in from left; content pushes right */}
      <div className="md:hidden">
        <aside
          className="fixed inset-y-0 left-0 z-50 w-72 h-full bg-gradient-to-b from-gray-800 via-gray-900 to-gray-950 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out"
          style={{ transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)' }}
        >
          <div
            className="flex items-center justify-end px-4 flex-shrink-0"
            style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.25rem)' }}
          >
            <button
              onClick={() => setSidebarOpen(false)}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4 flex flex-col flex-1 overflow-y-auto">
            <StoreCard />
            {isLowCredit && isOwner && (
              <Link href="/merchant/dashboard/credit" className="flex items-center gap-2 p-2.5 mb-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                <span className="text-[11px] text-amber-700 font-medium">{t.topUpNow}</span>
              </Link>
            )}
            <NavList />
          </div>
        </aside>
      </div>

      {/* Content wrapper — shifts right on mobile when sidebar is open */}
      <div
        onClick={() => { if (sidebarOpen) setSidebarOpen(false) }}
        className={`flex flex-col flex-1 min-h-screen transition-transform duration-300 ease-in-out md:translate-x-0 ${
          sidebarOpen ? 'translate-x-72' : 'translate-x-0'
        }`}
      >
        <Topbar
          merchantId={merchant.merchantId}
          onMenuClick={() => setSidebarOpen(o => !o)}
          menuOpen={sidebarOpen}
        />

        <div className="flex flex-1 overflow-hidden">

          {/* Desktop sidebar */}
          <aside className="hidden md:flex w-56 h-full bg-white border-r border-gray-100 flex-col">
            <div className="p-4 flex flex-col flex-1 overflow-y-auto">
              <StoreCard />
              {isLowCredit && isOwner && (
                <Link href="/merchant/dashboard/credit" className="flex items-center gap-2 p-2.5 mb-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                  <span className="text-[11px] text-amber-700 font-medium">{t.topUpNow}</span>
                </Link>
              )}
              <NavList />
            </div>
          </aside>

          {/* Page content */}
          <main className="flex-1 overflow-y-auto p-5 md:p-8">
            {isLowCredit && isOwner && (
              <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl mb-6">
                <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <p className="text-sm text-amber-700 flex-1">{t.lowCreditWarning}</p>
                <Link href="/merchant/dashboard/credit" className="text-sm font-medium text-amber-700 underline whitespace-nowrap">
                  {t.topUpNow}
                </Link>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
