'use client'
import { signOut } from 'next-auth/react'
import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import {
  LayoutDashboard, CreditCard, QrCode,
  BarChart2, Settings, LogOut, Menu, X,
  AlertTriangle, TrendingUp, Users, ScanLine
} from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'
import { HALAL_LABELS } from '@/types'
import { formatPrice } from '@/lib/countryConfig'
import type { MerchantSession } from '@/lib/auth'
import type { Merchant, MerchantPhoto } from '@prisma/client'
import type { LangKey } from '@/lib/i18n/translations'

const LANGS: { key: LangKey; label: string }[] = [
  { key: 'en', label: 'EN' },
  { key: 'zh', label: '中文' },
  { key: 'ms', label: 'BM' },
]

interface Props {
  merchant: Merchant & { photos: MerchantPhoto[] }
  session:  MerchantSession
}

export default function DashboardClient({ merchant, session }: Props) {
  const { lang, setLang, t } = useLang()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activeTab,   setActiveTab]   = useState('overview')

  const logo = merchant.photos.find(p => p.type === 'LOGO')
  const isLowCredit = Number(merchant.creditBalance) < Number(merchant.lowCreditAlert)
  const currency = merchant.currency as 'MYR' | 'SGD'

  const navItems = [
    { key: 'overview',  label: t.overview,        icon: LayoutDashboard },
    { key: 'credit',    label: t.creditAndPayout,  icon: CreditCard      },
    { key: 'scan',      label: t.scanQr,           icon: QrCode          },
    { key: 'reports',   label: t.reports,          icon: BarChart2       },
    { key: 'settings',  label: t.storeSettings,    icon: Settings        },
  ]

  const statusBadge = {
    PENDING:   { label: t.pendingReview, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    ACTIVE:    { label: t.active,        cls: 'bg-green-50 text-green-700 border-green-200' },
    SUSPENDED: { label: t.suspended,     cls: 'bg-red-50   text-red-700   border-red-200'   },
    REJECTED:  { label: t.rejected,      cls: 'bg-red-100  text-red-800   border-red-300'   },
  }[merchant.status] ?? { label: merchant.status, cls: 'bg-gray-100 text-gray-600 border-gray-200' }

  const Sidebar = ({ mobile = false }) => (
    <aside className={`${mobile ? 'w-64' : 'w-56'} min-h-full bg-white border-r border-gray-100 flex flex-col`}>
      {/* Mobile header */}
      {mobile && (
        <div className="flex items-center px-4 h-[56px] border-b border-gray-100 flex-shrink-0">
          <button onClick={() => setSidebarOpen(false)} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-gray-50 text-gray-500">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M13 16l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <div className="ml-3">
            <div id="logo" ></div>
          </div>
        </div>
      )}

      <div className="p-4 flex flex-col flex-1">
        {/* Store info */}
        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-4">
          {logo ? (
            <img src={logo.url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-jio-blue flex items-center justify-center flex-shrink-0">
              <span className="text-white font-bold text-sm">{merchant.storeName[0]}</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{merchant.storeName}</p>
            <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          </div>
        </div>

        {/* Nav */}
        <nav className="space-y-0.5 flex-1">
          {navItems.map(item => (
            <button
              key={item.key}
              onClick={() => { setActiveTab(item.key); setSidebarOpen(false) }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                activeTab === item.key
                  ? 'bg-blue-50 text-jio-blue font-medium'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </button>
          ))}
        </nav>

        {/* Logout */}
        <div className="border-t border-gray-100 pt-3 mt-3">
          <button
            onClick={() => signOut({ callbackUrl: '/merchant/login' })}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {t.logout}
          </button>
        </div>
      </div>
    </aside>
  )

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Topbar */}
      <header className="relative bg-white flex-shrink-0 z-10">
        <div className="px-4 md:px-6 h-[56px] flex items-center gap-3">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden w-9 h-9 flex flex-col items-center justify-center gap-[5px] rounded-lg hover:bg-gray-50">
            <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
            <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
            <span className="w-5 h-[1.5px] bg-gray-600 rounded-full block" />
          </button>
          <Link href="/merchant/dashboard">
            <div id="logo" ></div>
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            {LANGS.map(l => (
              <button key={l.key} onClick={() => setLang(l.key)}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-full border transition-colors ${
                  lang === l.key ? 'bg-blue-50 text-blue-700 border-blue-200' : 'text-gray-500 border-gray-200 hover:bg-gray-50'
                }`}>{l.label}</button>
            ))}
            <button className="relative ml-1 w-9 h-9 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50">
              <svg width="16" height="16" viewBox="0 0 15 15" fill="none">
                <path d="M7.5 2a4.5 4.5 0 0 1 4.5 4.5v2.5l1 1.5H2l1-1.5V6.5A4.5 4.5 0 0 1 7.5 2Z" stroke="currentColor" strokeWidth="1.2"/>
                <path d="M6 12.5a1.5 1.5 0 0 0 3 0" stroke="currentColor" strokeWidth="1.2"/>
              </svg>
            </button>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-[3px]" style={{
          background: 'linear-gradient(to right, #26C18E 0%, #26C18E 28%, #F5A623 38%, #F5A623 50%, #3B7FE8 62%, #3B7FE8 100%)',
        }} />
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Desktop sidebar */}
        <div className="hidden md:block h-full">
          <Sidebar />
        </div>

        {/* Mobile sidebar */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div className="absolute inset-0 bg-black/30" onClick={() => setSidebarOpen(false)} />
            <div className="relative h-full shadow-xl transition-transform duration-200">
              <Sidebar mobile />
            </div>
          </div>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-y-auto p-5 md:p-8">

          {/* Low credit warning */}
          {isLowCredit && (
            <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl mb-6">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0" />
              <p className="text-sm text-amber-700 flex-1">{t.lowCreditWarning}</p>
              <button onClick={() => setActiveTab('credit')}
                className="text-sm font-medium text-amber-700 underline whitespace-nowrap">
                {t.topUpNow}
              </button>
            </div>
          )}

          {/* Overview tab */}
          {activeTab === 'overview' && (
            <div>
              <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.overview}</h1>

              {/* Stat cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
                <div className="card p-4">
                  <p className="text-xs text-gray-500 mb-1">{t.creditBalance}</p>
                  <p className={`text-2xl font-semibold ${isLowCredit ? 'text-amber-600' : 'text-gray-900'}`}>
                    {formatPrice(Number(merchant.creditBalance), currency)}
                  </p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-gray-500 mb-1">{t.totalScans}</p>
                  <p className="text-2xl font-semibold text-gray-900">0</p>
                </div>
                <div className="card p-4">
                  <p className="text-xs text-gray-500 mb-1">{t.totalReferrals}</p>
                  <p className="text-2xl font-semibold text-gray-900">0</p>
                </div>
              </div>

              {/* Store info summary */}
              <div className="card p-5">
                <div className="flex items-start gap-4">
                  {logo ? (
                    <img src={logo.url} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-jio-blue flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-2xl">{merchant.storeName[0]}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h2 className="text-base font-semibold text-gray-900">{merchant.storeName}</h2>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${
                        merchant.halalStatus === 'HALAL_MALAY_OWNER'     ? 'bg-green-50 text-green-700 border-green-200' :
                        merchant.halalStatus === 'HALAL_NON_MALAY_OWNER' ? 'bg-teal-50 text-teal-700 border-teal-200'   :
                        'bg-gray-100 text-gray-600 border-gray-200'
                      }`}>
                        {HALAL_LABELS[merchant.halalStatus].en}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mb-1">{merchant.address}</p>
                    <p className="text-sm text-gray-500">{merchant.contactNumber}</p>
                  </div>
                  <Link href="/merchant/dashboard?tab=settings"
                    className="text-xs text-jio-blue font-medium hover:underline flex-shrink-0">
                    Edit →
                  </Link>
                </div>
                {merchant.descriptionEn && (
                  <p className="text-sm text-gray-600 mt-4 pt-4 border-t border-gray-100">
                    {merchant.descriptionEn}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Placeholder tabs */}
          {activeTab === 'credit' && (
            <div>
              <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.creditAndPayout}</h1>
              <div className="card p-8 text-center text-gray-400">
                <CreditCard className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Credit & payout management — coming soon</p>
              </div>
            </div>
          )}
          {activeTab === 'scan' && (
            <div>
              <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.scanQr}</h1>
              <div className="card p-8 text-center text-gray-400">
                <QrCode className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">QR scan confirmation — coming soon</p>
              </div>
            </div>
          )}
          {activeTab === 'reports' && (
            <div>
              <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.reports}</h1>
              <div className="card p-8 text-center text-gray-400">
                <BarChart2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Reports & analytics — coming soon</p>
              </div>
            </div>
          )}
          {activeTab === 'settings' && (
            <div>
              <h1 className="text-lg font-semibold text-gray-900 mb-6">{t.storeSettings}</h1>
              <div className="card p-8 text-center text-gray-400">
                <Settings className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Store settings — coming soon</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
