'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Copy, Check, Share2, ExternalLink } from 'lucide-react'
import { useLang } from '@/lib/i18n/useLang'

interface MerchantShare {
  merchantId:  string
  slug:        string
  storeName:   string
  storeNameZh: string | null
  storeNameMs: string | null
  city:        string | null
  logoUrl:     string | null
  visitCount:  number
  lastVisit:   string | null
}

interface Props {
  userId:    string
  merchants: MerchantShare[]
}

function ShareCard({ m, userId }: { m: MerchantShare; userId: string }) {
  const { t, lang } = useLang()
  const [copied, setCopied] = useState(false)

  const resolvedName =
    (lang === 'zh' && m.storeNameZh) ? m.storeNameZh :
    (lang === 'ms' && m.storeNameMs) ? m.storeNameMs :
    m.storeName

  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://jio.zone'}/${m.slug}?ref=${userId}`

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({ url: shareUrl }).catch(() => {})
    } else {
      handleCopy()
    }
  }

  return (
    <div className="card p-4">
      <div className="flex items-center gap-3 mb-3">
        {m.logoUrl ? (
          <img src={m.logoUrl} alt="" className="w-10 h-10 rounded-xl object-cover flex-shrink-0" />
        ) : (
          <div className="w-10 h-10 rounded-xl bg-jio-blue flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm">{resolvedName[0]}</span>
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{resolvedName}</p>
          <p className="text-xs text-gray-400">
            {m.city && `${m.city} · `}{m.visitCount} {t.shareVisits}
          </p>
        </div>
        <Link href={`/${m.slug}`}
          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 hover:text-jio-blue transition-colors">
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>

      <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 border border-gray-100 mb-3">
        <span className="text-xs text-gray-500 truncate flex-1 font-mono">{shareUrl}</span>
      </div>

      <div className="flex gap-2">
        <button onClick={handleCopy}
          className="flex items-center justify-center gap-1.5 flex-1 py-2 rounded-xl bg-jio-blue text-white text-sm font-medium active:scale-95 transition-transform">
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? t.shareCopied : t.shareCopy}
        </button>
        <button onClick={handleShare}
          className="flex items-center justify-center gap-1.5 flex-1 py-2 rounded-xl bg-gray-100 text-gray-700 text-sm font-medium active:scale-95 transition-transform">
          <Share2 className="w-4 h-4" />
          {t.shareBtn}
        </button>
      </div>
    </div>
  )
}

export default function UserSharesClient({ userId, merchants }: Props) {
  const { t } = useLang()

  return (
    <div className="max-w-xl">
      <h1 className="text-lg font-semibold text-gray-900 mb-1">{t.shareMyLinks}</h1>
      <p className="text-sm text-gray-500 mb-6">{t.shareMyLinksSub}</p>

      {merchants.length === 0 ? (
        <div className="card p-8 text-center text-sm text-gray-400">
          {t.shareNoLinks}
        </div>
      ) : (
        <div className="space-y-3">
          {merchants.map(m => (
            <ShareCard key={m.merchantId} m={m} userId={userId} />
          ))}
        </div>
      )}
    </div>
  )
}
