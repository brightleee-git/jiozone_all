'use client'
// src/app/u/[userId]/UserProfileClient.tsx
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import {
  QrCode, Heart, ShoppingBag, Star, Crown,
  LogOut, ChevronRight, Store, Clock, Sparkles,
  TrendingUp, Wallet
} from 'lucide-react'
import QRCodeDisplay from './QRCodeDisplay'

const TIER_COLORS: Record<string, string> = {
  STARTER:  'bg-gray-100 text-gray-600',
  BRONZE:   'bg-amber-100 text-amber-700',
  SILVER:   'bg-slate-100 text-slate-700',
  GOLD:     'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-purple-100 text-purple-700',
}

interface UserData {
  id:            string
  name:          string | null
  email:         string | null
  tier:          string
  totalSpent:    number
  rewardsWallet: number
  createdAt:     string
  merchantCustomers: Array<{
    visitCount:  number
    totalSpent:  number
    isVip:       boolean
    lastVisit:   string | null
    merchant: {
      id:        string
      storeName: string
      slug:      string | null
      city:      string
      category:  string
      photos:    Array<{ url: string }>
    }
    vipTier: {
      tierName:          string
      tierLevel:         number
      couponDiscountPct: number
    } | null
  }>
  likedMerchants: Array<{
    merchant: {
      id:       string
      storeName: string
      slug:      string | null
      city:      string
      category:  string
      photos:    Array<{ url: string }>
    }
  }>
  purchases: Array<{
    id:          string
    scanType:    string
    amount:      number
    discountAmt: number
    finalAmount: number
    confirmedAt: string
    merchant:    { storeName: string; slug: string | null }
  }>
}

type Tab = 'qr' | 'visited' | 'liked' | 'history'

export default function UserProfileClient({
  user,
  isOwner,
}: {
  user: UserData
  isOwner: boolean
}) {
  const [tab, setTab]         = useState<Tab>('qr')
  const [showQR, setShowQR]   = useState(false)
  const router                = useRouter()

  const tabs: { key: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'qr',      label: 'My QR',   icon: <QrCode className="w-4 h-4" /> },
    { key: 'visited', label: 'Visited',  icon: <Store className="w-4 h-4" />,  count: user.merchantCustomers.length },
    { key: 'liked',   label: 'Liked',    icon: <Heart className="w-4 h-4" />,  count: user.likedMerchants.length },
    { key: 'history', label: 'History',  icon: <Clock className="w-4 h-4" />,  count: user.purchases.length },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">j</span>
            </div>
            <span className="text-sm font-semibold text-gray-700">jio.zone</span>
          </Link>
          {isOwner && (
            <button
              onClick={() => signOut({ callbackUrl: '/user/login' })}
              className="text-gray-400 hover:text-gray-600 p-1.5"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Profile Header */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-lg mx-auto px-4 py-6">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-100">
              <span className="text-white font-bold text-2xl">
                {(user.name ?? 'U')[0].toUpperCase()}
              </span>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-gray-900 truncate">
                  {user.name ?? 'User'}
                </h1>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${TIER_COLORS[user.tier] ?? TIER_COLORS.STARTER}`}>
                  {user.tier}
                </span>
              </div>
              <p className="text-sm text-gray-500 truncate">{user.email}</p>
              <div className="flex items-center gap-3 mt-2">
                <div className="flex items-center gap-1 text-xs text-gray-600">
                  <ShoppingBag className="w-3.5 h-3.5 text-blue-500" />
                  <span>RM {user.totalSpent.toFixed(2)} spent</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>RM {user.rewardsWallet.toFixed(2)} rewards</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-lg mx-auto px-4 flex gap-1 pb-0">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.icon}
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span className={`text-[10px] rounded-full px-1.5 py-0.5 font-bold ${
                  tab === t.key ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'
                }`}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-lg mx-auto px-4 py-4">

        {/* QR Tab */}
        {tab === 'qr' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-6 text-center shadow-sm border border-gray-100">
              <p className="text-sm text-gray-500 mb-4">
                Show this QR code to merchants when making a purchase
              </p>
              <div className="flex justify-center">
                <QRCodeDisplay userId={user.id} name={user.name ?? 'User'} />
              </div>
              <p className="text-xs text-gray-400 mt-4">
                Scan ID: {user.id.slice(0, 8).toUpperCase()}
              </p>
            </div>

            {/* VIP Status Summary */}
            {user.merchantCustomers.some(mc => mc.isVip) && (
              <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-2xl p-4 border border-amber-100">
                <div className="flex items-center gap-2 mb-3">
                  <Crown className="w-4 h-4 text-amber-600" />
                  <span className="text-sm font-semibold text-amber-800">Your VIP Status</span>
                </div>
                <div className="space-y-2">
                  {user.merchantCustomers
                    .filter(mc => mc.isVip && mc.vipTier)
                    .map(mc => (
                      <div key={mc.merchant.id} className="flex items-center justify-between">
                        <span className="text-sm text-amber-900">{mc.merchant.storeName}</span>
                        <div className="flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5 text-amber-600" />
                          <span className="text-xs font-semibold text-amber-700">
                            {mc.vipTier?.tierName} · {mc.vipTier?.couponDiscountPct}% off
                          </span>
                        </div>
                      </div>
                    ))
                  }
                </div>
              </div>
            )}

            {/* Quick stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
                <p className="text-xl font-bold text-gray-900">{user.merchantCustomers.length}</p>
                <p className="text-xs text-gray-500 mt-0.5">Stores visited</p>
              </div>
              <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
                <p className="text-xl font-bold text-gray-900">{user.purchases.length}</p>
                <p className="text-xs text-gray-500 mt-0.5">Purchases</p>
              </div>
              <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-gray-100">
                <p className="text-xl font-bold text-emerald-600">
                  {user.merchantCustomers.filter(mc => mc.isVip).length}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">VIP stores</p>
              </div>
            </div>
          </div>
        )}

        {/* Visited Tab */}
        {tab === 'visited' && (
          <div className="space-y-3">
            {user.merchantCustomers.length === 0 ? (
              <EmptyState icon={<Store />} text="No visits yet. Go visit a store!" />
            ) : (
              user.merchantCustomers.map(mc => (
                <div key={mc.merchant.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-3">
                    {/* Logo */}
                    <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {mc.merchant.photos[0] ? (
                        <img src={mc.merchant.photos[0].url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Store className="w-5 h-5 text-gray-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {mc.merchant.storeName}
                        </p>
                        {mc.isVip && mc.vipTier && (
                          <span className="flex items-center gap-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full">
                            <Crown className="w-2.5 h-2.5" />
                            {mc.vipTier.tierName}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-gray-500">{mc.visitCount} visits</span>
                        <span className="text-xs text-gray-500">RM {mc.totalSpent.toFixed(2)} spent</span>
                      </div>
                      {mc.isVip && mc.vipTier && (
                        <p className="text-xs text-amber-600 font-medium mt-0.5">
                          {mc.vipTier.couponDiscountPct}% VIP discount
                        </p>
                      )}
                    </div>

                    <Link
                      href={`/${mc.merchant.slug ?? mc.merchant.id}`}
                      className="text-gray-400 hover:text-blue-600 flex-shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Liked Tab */}
        {tab === 'liked' && (
          <div className="space-y-3">
            {user.likedMerchants.length === 0 ? (
              <EmptyState icon={<Heart />} text="No liked stores yet." />
            ) : (
              user.likedMerchants.map(({ merchant }) => (
                <Link
                  key={merchant.id}
                  href={`/${merchant.slug ?? merchant.id}`}
                  className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center gap-3 hover:border-blue-200 transition-colors block"
                >
                  <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {merchant.photos[0] ? (
                      <img src={merchant.photos[0].url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Store className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{merchant.storeName}</p>
                    <p className="text-xs text-gray-500">{merchant.city}</p>
                  </div>
                  <Heart className="w-4 h-4 text-red-400 fill-red-400 flex-shrink-0" />
                </Link>
              ))
            )}
          </div>
        )}

        {/* History Tab */}
        {tab === 'history' && (
          <div className="space-y-3">
            {user.purchases.length === 0 ? (
              <EmptyState icon={<Clock />} text="No purchase history yet." />
            ) : (
              user.purchases.map(p => (
                <div key={p.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{p.merchant.storeName}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {new Date(p.confirmedAt).toLocaleDateString('en-MY', {
                          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900">RM {p.finalAmount.toFixed(2)}</p>
                      {p.discountAmt > 0 && (
                        <p className="text-xs text-emerald-600">-RM {p.discountAmt.toFixed(2)} saved</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      p.scanType === 'COUPON' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {p.scanType === 'COUPON' ? '🎫 Coupon' : '✓ Check-in'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

      </div>
    </div>
  )
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="text-center py-12 text-gray-400">
      <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
        {icon}
      </div>
      <p className="text-sm">{text}</p>
    </div>
  )
}
