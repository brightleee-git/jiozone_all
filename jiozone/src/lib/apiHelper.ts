/**
 * src/lib/apiHelper.ts
 * ─────────────────────────────────────────────────────────
 * 统一 API 安全层 — 所有 merchant API routes 必须通过这里
 *
 * 提供：
 *   requireMerchantAuth(minRole?)  — 验证 merchant session + role 检查
 *   validateBody()                 — Zod schema 验证 request body
 *   apiError()                     — 统一错误响应格式
 *   apiOk()                        — 统一成功响应格式
 *   rateLimit()                    — 内存 rate limiting
 *   getIp()                        — 提取真实 IP
 *   handleIdempotency()            — P2002 幂等处理（scanCode unique violation）
 * ─────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'
import { z, ZodSchema } from 'zod'

// ─── Types ────────────────────────────────────────────────

export interface MerchantAuthResult {
  merchantUserId: string
  merchantId:     string
  merchantRole:   string   // OWNER | MANAGER | CASHIER
  email:          string
  status:         string
  country:        string
  currency:       string
}

// ─── 1. Session + Role 验证 ───────────────────────────────

/**
 * Verify merchant session. Optionally enforce minimum role.
 *
 * Role hierarchy: OWNER(3) > MANAGER(2) > CASHIER(1)
 *
 * Usage:
 *   // Any staff
 *   const auth = await requireMerchantAuth()
 *   if (auth instanceof NextResponse) return auth
 *
 *   // Reports: manager or above
 *   const auth = await requireMerchantAuth('MANAGER')
 *   if (auth instanceof NextResponse) return auth
 *
 *   // Settings: owner only
 *   const auth = await requireMerchantAuth('OWNER')
 *   if (auth instanceof NextResponse) return auth
 */
export async function requireMerchantAuth(
  minRole?: 'OWNER' | 'MANAGER' | 'CASHIER'
): Promise<MerchantAuthResult | NextResponse> {
  const session = await getServerSession(authOptions)

  if (!session?.user) return apiError('Unauthorized', 401)

  const user = session.user as any

  if (user.role !== 'MERCHANT') return apiError('Forbidden', 403)
  if (!user.merchantUserId)     return apiError('Invalid session', 401)

  if (minRole) {
    const hierarchy = { OWNER: 3, MANAGER: 2, CASHIER: 1 }
    const userLevel = hierarchy[user.merchantRole as keyof typeof hierarchy] ?? 0
    const required  = hierarchy[minRole]
    if (userLevel < required) return apiError('Insufficient role', 403)
  }

  return {
    merchantUserId: user.merchantUserId,
    merchantId:     user.merchantId,
    merchantRole:   user.merchantRole ?? 'CASHIER',
    email:          user.email    ?? '',
    status:         user.status   ?? '',
    country:        user.country  ?? 'MY',
    currency:       user.currency ?? 'MYR',
  }
}

// ─── User session auth ────────────────────────────────────

export interface UserAuthResult {
  userId: string
  email:  string
}

export async function requireUserAuth(): Promise<UserAuthResult | NextResponse> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return apiError('Unauthorized', 401)
  const user = session.user as any
  if (user.role !== 'USER' || !user.userId) return apiError('Forbidden', 403)
  return { userId: user.userId, email: user.email ?? '' }
}

// ─── 2. Request body 验证 ─────────────────────────────────

export async function validateBody<T>(
  req: NextRequest,
  schema: ZodSchema<T>
): Promise<T | NextResponse> {
  try {
    const raw    = await req.json()
    const result = schema.safeParse(raw)

    if (!result.success) {
      const messages = result.error.errors.map(e => ({
        field:   e.path.join('.'),
        message: e.message,
      }))
      return NextResponse.json(
        { error: 'Validation failed', details: messages },
        { status: 400 }
      )
    }

    return result.data
  } catch {
    return apiError('Invalid JSON body', 400)
  }
}

// ─── 3. 统一响应格式 ──────────────────────────────────────

export function apiError(message: string, status: number = 400): NextResponse {
  return NextResponse.json({ error: message }, { status })
}

export function apiOk<T>(data: T, status: number = 200): NextResponse {
  return NextResponse.json(data, { status })
}

// ─── 4. 幂等性处理 ────────────────────────────────────────

/**
 * Detect Prisma P2002 unique constraint violations (idempotency).
 *
 * Use in confirm/scan API to handle double-submit (slow network, double tap).
 * Instead of returning 500, return a clear "already processed" message.
 *
 * Usage in confirm route:
 *   try {
 *     const purchase = await prisma.$transaction([...])
 *     return apiOk({ purchase })
 *   } catch (err) {
 *     const idempotent = handleIdempotency(err, 'scanCode')
 *     if (idempotent) return idempotent   // 409 already processed
 *     throw err
 *   }
 */
export function handleIdempotency(
  err: unknown,
  field: string = 'scanCode'
): NextResponse | null {
  if (
    err instanceof Error &&
    (err as any).code === 'P2002'
  ) {
    return NextResponse.json(
      {
        error:   'Already processed',
        message: `This ${field} has already been confirmed.`,
        code:    'ALREADY_PROCESSED',
      },
      { status: 409 }
    )
  }
  return null
}

// ─── 5. Atomic credit deduction ──────────────────────────
//
// DO NOT use prisma.merchant.update({ data: { creditBalance: { decrement: X } } })
// That pattern has a race condition (read then write).
//
// Use this raw query inside your $transaction instead:
//
//   const result = await prisma.$executeRaw`
//     UPDATE merchants
//     SET credit_balance = credit_balance - ${amount}
//     WHERE id = ${merchantId}
//     AND credit_balance >= ${amount}
//   `
//   if (result === 0) throw new Error('INSUFFICIENT_CREDIT')
//
// result === 0 means balance was too low — the WHERE guard prevented the update.
// This is atomic at the DB level, no race condition possible.

// ─── 6. Rate Limiting（内存版） ───────────────────────────

interface RateLimitEntry {
  count:     number
  resetTime: number
}

const rateLimitStore = new Map<string, RateLimitEntry>()

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) rateLimitStore.delete(key)
  }
}, 60_000)

export function rateLimit(
  key:      string,
  limit:    number,
  windowMs: number
): NextResponse | null {
  const now   = Date.now()
  const entry = rateLimitStore.get(key)

  if (!entry || now > entry.resetTime) {
    rateLimitStore.set(key, { count: 1, resetTime: now + windowMs })
    return null
  }

  if (entry.count >= limit) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000)
    return NextResponse.json(
      { error: 'Too many requests, please try again later.' },
      {
        status:  429,
        headers: { 'Retry-After': String(retryAfter) },
      }
    )
  }

  entry.count++
  return null
}

// ─── 7. IP 提取 ───────────────────────────────────────────

export function getIp(req: NextRequest): string {
  return (
    req.headers.get('cf-connecting-ip')    ??
    req.headers.get('x-real-ip')           ??
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    'unknown'
  )
}
