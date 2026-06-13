// src/middleware.ts
import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl
    const token = req.nextauth.token as any

    // ── Admin ──────────────────────────────────────────────
    if (pathname.startsWith('/admin/dashboard')) {
      const isAdmin = token?.role === 'ADMIN' || token?.role === 'SUPERADMIN'
      if (!isAdmin) {
        return NextResponse.redirect(new URL('/admin/login', req.url))
      }
    }

    // ── Merchant dashboard ─────────────────────────────────
    // v11: check merchantUserId (MerchantUser) instead of merchantId
    if (pathname.startsWith('/merchant/dashboard')) {
      if (!token?.merchantUserId) {
        return NextResponse.redirect(new URL('/merchant/login', req.url))
      }
    }

    // ── Merchant settings: OWNER only ─────────────────────
    // Fine-grained role check for sensitive pages.
    // API routes do their own role check via requireMerchantAuth('OWNER').
    // This middleware check is a UX guard (redirect), not the security layer.
    const ownerOnlyPaths = [
      '/merchant/dashboard/settings',
      '/merchant/dashboard/schedule',
      '/merchant/dashboard/vip',
      '/merchant/dashboard/coupon',
      '/merchant/dashboard/credit',
    ]
    if (ownerOnlyPaths.some(p => pathname.startsWith(p))) {
      if (token?.merchantRole !== 'OWNER') {
        return NextResponse.redirect(new URL('/merchant/dashboard', req.url))
      }
    }

    // ── Reports: MANAGER or above ─────────────────────────
    if (pathname.startsWith('/merchant/dashboard/reports')) {
      const role = token?.merchantRole
      if (role !== 'OWNER' && role !== 'MANAGER') {
        return NextResponse.redirect(new URL('/merchant/dashboard', req.url))
      }
    }

    // ── Scan API (any merchant staff) ─────────────────────
    if (pathname.startsWith('/api/scan')) {
      if (!token?.merchantUserId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
    }

    // ── User dashboard ────────────────────────────────────
    if (pathname.startsWith('/user/dashboard')) {
      if (token?.role !== 'USER') {
        return NextResponse.redirect(new URL('/user/login', req.url))
      }
    }

    // ── User API (protected) ───────────────────────────────
    if (pathname.startsWith('/api/user/like')) {
      if (token?.role !== 'USER') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: () => true,
    },
  }
)

export const config = {
  matcher: [
    '/merchant/dashboard/:path*',
    '/admin/dashboard/:path*',
    '/user/dashboard/:path*',
    '/api/scan/:path*',
    '/api/user/like',
  ],
}
