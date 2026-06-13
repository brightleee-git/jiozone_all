'use client'
// src/app/admin/dashboard/AdminShell.tsx

import { useState }      from 'react'
import Link              from 'next/link'
import Image             from 'next/image'
import { usePathname }   from 'next/navigation'
import { signOut }       from 'next-auth/react'
import {
  LayoutDashboard, Store, List,
  CreditCard, ChevronLeft, LogOut, Settings2, TrendingUp, Bell,
} from 'lucide-react'

export interface AdminShellProps {
  admin: {
    name:  string
    email: string
    role:  string
  }
  children: React.ReactNode
}

const navItems = [
  { href: '/admin/dashboard',           label: 'Overview',  icon: LayoutDashboard },
  { href: '/admin/dashboard/merchants', label: 'Merchants', icon: Store            },
  { href: '/admin/dashboard/revenue',   label: 'Revenue',   icon: TrendingUp       },
  { href: '/admin/dashboard/topups',    label: 'Credits',   icon: CreditCard       },
  { href: '/admin/dashboard/lookups',   label: 'Lookups',   icon: List             },
  { href: '/admin/dashboard/defaults',  label: 'Defaults',  icon: Settings2        },
  { href: '/admin/dashboard/notifications', label: 'Notifications', icon: Bell     },
]

export default function AdminShell({ admin, children }: AdminShellProps) {
  const pathname                      = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <aside className={`${mobile ? 'w-56' : 'w-48'} h-full bg-gray-900 border-r border-gray-800 flex flex-col`}>

      {mobile && (
        <div className="flex items-center px-4 h-14 border-b border-gray-800 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-800 text-gray-400"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="ml-3 text-sm font-medium text-gray-300">Admin</span>
        </div>
      )}

      <div className="p-3 flex flex-col flex-1 overflow-y-auto">

        <div className="flex items-center gap-2.5 p-2.5 bg-gray-800 rounded-lg mb-4">
          <div className="w-7 h-7 rounded-md bg-jio-teal flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-xs">{admin.name[0]}</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-200 truncate">{admin.name}</p>
            <p className="text-[10px] text-gray-500 truncate">{admin.role}</p>
          </div>
        </div>

        <nav className="space-y-0.5 flex-1">
          {navItems.map(item => {
            const isActive =
              item.href === '/admin/dashboard'
                ? pathname === '/admin/dashboard'
                : pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                  isActive
                    ? 'bg-gray-700 text-white font-medium'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                }`}
              >
                <item.icon className="w-3.5 h-3.5 flex-shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-gray-800 pt-3 mt-3">
          <button
            onClick={() => signOut({ callbackUrl: '/admin/login' })}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-gray-500 hover:bg-red-950 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </aside>
  )

  const pageTitle = navItems.find(item =>
    item.href === '/admin/dashboard'
      ? pathname === '/admin/dashboard'
      : pathname.startsWith(item.href)
  )?.label ?? 'Admin'

  return (
    <div className="min-h-screen flex flex-col bg-gray-950 text-white">

      <header className="bg-gray-900 border-b border-gray-800 flex-shrink-0 z-10 sticky top-0">
        <div className="px-4 h-14 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-[5px] rounded-lg hover:bg-gray-800"
            aria-label="Open menu"
          >
            <span className="w-4 h-[1.5px] bg-gray-400 rounded-full block" />
            <span className="w-4 h-[1.5px] bg-gray-400 rounded-full block" />
            <span className="w-4 h-[1.5px] bg-gray-400 rounded-full block" />
          </button>

          <Link href="/admin/dashboard">
            <Image
              src="/jio.png"
              alt="jio.zone"
              width={64}
              height={32}
              className="object-contain"
              style={{ width: 'auto', height: '28px' }}
            />
          </Link>

          <span className="text-gray-700 text-sm hidden md:block">/</span>
          <span className="text-gray-400 text-sm font-medium hidden md:block">{pageTitle}</span>

          <div className="ml-auto flex items-center gap-3">
            <span className="text-xs text-gray-500 hidden md:block">{admin.name}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded border font-medium ${
              admin.role === 'SUPERADMIN'
                ? 'bg-amber-950 text-amber-400 border-amber-900'
                : 'bg-gray-800 text-gray-400 border-gray-700'
            }`}>
              {admin.role}
            </span>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="hidden md:block h-full">
          <SidebarContent />
        </div>

        {sidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
            <div className="relative h-full shadow-xl">
              <SidebarContent mobile />
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-5 md:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
