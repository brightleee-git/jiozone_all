'use client'
import { signOut } from 'next-auth/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import {
  UserCircle, Ticket, Crown, BarChart2, LogOut, X, Share2, Receipt, TrendingUp,
} from 'lucide-react'
import Topbar from '@/components/layout/Topbar'
import { useLang } from '@/lib/i18n/useLang'

export interface ShellUser {
  id:    string
  name:  string | null
  email: string | null
  tier:  string
}

interface Props {
  user:     ShellUser
  children: React.ReactNode
}

const NAV_ITEMS = [
  { key: 'coupons',   href: '/user/dashboard/coupons',   tKey: 'userNavCoupons',   icon: Ticket     },
  { key: 'purchases', href: '/user/dashboard/purchases', tKey: 'userNavPurchases', icon: Receipt    },
  { key: 'shares',    href: '/user/dashboard/shares',    tKey: 'userNavShares',    icon: Share2     },
  { key: 'earnings',  href: '/user/dashboard/earnings',  tKey: 'userNavEarnings',  icon: TrendingUp },
  { key: 'vip',       href: '/user/dashboard/vip',       tKey: 'userNavVip',       icon: Crown      },
  { key: 'profile',   href: '/user/dashboard/profile',   tKey: 'userNavProfile',   icon: UserCircle },
] as const

const TIER_COLORS: Record<string, string> = {
  STARTER:  'bg-gray-100 text-gray-600',
  BRONZE:   'bg-amber-100 text-amber-700',
  SILVER:   'bg-slate-100 text-slate-700',
  GOLD:     'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-purple-100 text-purple-700',
}

// Register FCM token when running inside Capacitor app
async function registerFcmToken() {
  try {
    const { Capacitor } = await import('@capacitor/core' as any)
    if (!Capacitor.isNativePlatform()) return

    const { PushNotifications } = await import('@capacitor/push-notifications')

    // Request permission
    const perm = await PushNotifications.requestPermissions()
    if (perm.receive !== 'granted') return

    await PushNotifications.register()

    // Listen for token
    PushNotifications.addListener('registration', async (token) => {
      try {
        await fetch('/api/user/fcm-token', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ token: token.value }),
        })
      } catch {}
    })

    // Navigate to actionUrl when user taps the notification
    PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      const url = action.notification.data?.actionUrl
      if (url) window.location.href = url
    })
  } catch {}
}

export default function UserDashboardShell({ user, children }: Props) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { t } = useLang()

  useEffect(() => { setSidebarOpen(false) }, [pathname])
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [sidebarOpen])

  // Register FCM token once on mount
  useEffect(() => { registerFcmToken() }, [])

  const initial  = (user.name ?? user.email ?? '?')[0].toUpperCase()
  const tierCls  = TIER_COLORS[user.tier] ?? TIER_COLORS.STARTER

  const UserCard = () => (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-4">
      <div className="w-10 h-10 rounded-lg bg-jio-blue flex items-center justify-center flex-shrink-0">
        <span className="text-white font-bold text-sm">{initial}</span>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900 truncate">{user.name ?? 'User'}</p>
        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${tierCls}`}>
          {user.tier}
        </span>
      </div>
    </div>
  )

  const NavList = () => (
    <>
      <nav className="space-y-0.5 flex-1">
        {NAV_ITEMS.map(item => {
          const isActive = pathname.startsWith(item.href)
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive ? 'bg-blue-50 text-jio-blue font-medium' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {t[item.tKey]}
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-gray-100 pt-3 mt-3">
        <button
          onClick={() => signOut({ callbackUrl: '/user/login' })}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          {t.userNavLogout}
        </button>
      </div>
    </>
  )

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 overflow-x-clip">

      {/* Mobile sidebar — fixed, slides in from left; content pushes right */}
      <div className="md:hidden">
        <aside
          className="fixed inset-y-0 left-0 z-50 w-72 h-full bg-white flex flex-col shadow-2xl transition-transform duration-300 ease-in-out"
          style={{ transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)' }}
        >
          <div
            className="flex items-center justify-end px-4 flex-shrink-0"
            style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.25rem)' }}
          >
            <button
              onClick={() => setSidebarOpen(false)}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-50 text-gray-400 hover:text-gray-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4 flex flex-col flex-1 overflow-y-auto">
            <UserCard />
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
        <Topbar onMenuClick={() => setSidebarOpen(o => !o)} menuOpen={sidebarOpen} />

        <div className="flex flex-1 overflow-hidden">

          {/* Desktop sidebar */}
          <aside className="hidden md:flex w-56 h-full bg-white border-r border-gray-100 flex-col">
            <div className="p-4 flex flex-col flex-1 overflow-y-auto">
              <UserCard />
              <NavList />
            </div>
          </aside>

          {/* Page content */}
          <main className="flex-1 overflow-y-auto p-5 md:p-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
