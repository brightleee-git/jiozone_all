import type { Metadata, Viewport } from 'next'
import './globals.css'
import { LangProvider }  from '@/lib/i18n/useLang'
import SessionWrapper    from '@/components/layout/SessionWrapper'
import DeepLinkHandler   from '@/components/layout/DeepLinkHandler'
import PullToRefresh     from '@/components/layout/PullToRefresh'

export const metadata: Metadata = {
  title: 'jio.zone — Merchant Portal',
  description: 'Social commerce referral platform for local merchants',
  icons: {
    icon:     '/favicon.ico',
    shortcut: '/icon.png',
    apple:    '/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  width:        'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit:  'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ overscrollBehavior: 'none' }}>
      <body style={{ overscrollBehavior: 'none' }}>
        <SessionWrapper>
          <LangProvider>
<DeepLinkHandler />
            <PullToRefresh />
            {children}
          </LangProvider>
        </SessionWrapper>
      </body>
    </html>
  )
}
