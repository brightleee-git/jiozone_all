import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { OAuth2Client } from 'google-auth-library'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { jwtVerify, createRemoteJWKSet } from 'jose'

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

const appleJWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'))

async function verifyAppleIdToken(idToken: string, audience = process.env.APPLE_USER_APP_BUNDLE_ID) {
  const { payload } = await jwtVerify(idToken, appleJWKS, {
    issuer:   'https://appleid.apple.com',
    audience, // e.g. zone.jio.user / zone.jio.merchant
  })
  return payload as { sub: string; email?: string }
}

export const authOptions: NextAuthOptions = {
  providers: [

    // ── Google login (User only) ─────────────────────────
    GoogleProvider({
      clientId:     process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    // ── Google Native (Capacitor app) ────────────────────
    CredentialsProvider({
      id:   'google-native',
      name: 'Google Native',
      credentials: { idToken: { type: 'text' } },
      async authorize(credentials) {
        if (!credentials?.idToken) return null
        try {
          const ticket = await googleClient.verifyIdToken({
            idToken:  credentials.idToken,
            audience: process.env.GOOGLE_CLIENT_ID!,
          })
          const payload = ticket.getPayload()
          if (!payload?.email) return null

          const dbUser = await prisma.user.upsert({
            where:  { email: payload.email },
            update: { name: payload.name ?? undefined, avatarUrl: payload.picture ?? undefined },
            create: {
              email:     payload.email,
              name:      payload.name ?? payload.email.split('@')[0],
              avatarUrl: payload.picture ?? null,
              tier:      'STARTER',
            },
            select: { id: true, tier: true },
          })

          return {
            id:       dbUser.id,
            email:    payload.email,
            name:     payload.name ?? '',
            image:    payload.picture ?? null,
            role:     'USER',
            userId:   dbUser.id,
            userTier: dbUser.tier,
          }
        } catch {
          return null
        }
      },
    }),

    // ── Apple Native (Capacitor user app, iOS) ───────────
    CredentialsProvider({
      id:   'apple-native',
      name: 'Apple Native',
      credentials: {
        idToken:  { type: 'text' },
        fullName: { type: 'text' }, // only sent by Apple on first sign-in
      },
      async authorize(credentials) {
        if (!credentials?.idToken) return null
        try {
          const payload = await verifyAppleIdToken(credentials.idToken)
          const email = payload.email?.toLowerCase()

          let dbUser = await prisma.user.findUnique({
            where:  { appleId: payload.sub },
            select: { id: true, tier: true, email: true, name: true },
          })

          if (!dbUser && email) {
            dbUser = await prisma.user.upsert({
              where:  { email },
              update: { appleId: payload.sub },
              create: {
                email,
                appleId: payload.sub,
                name:    credentials.fullName || email.split('@')[0],
                tier:    'STARTER',
              },
              select: { id: true, tier: true, email: true, name: true },
            })
          }

          if (!dbUser && !email) {
            dbUser = await prisma.user.create({
              data: {
                appleId: payload.sub,
                name:    credentials.fullName || 'Apple User',
                tier:    'STARTER',
              },
              select: { id: true, tier: true, email: true, name: true },
            })
          }

          if (!dbUser) return null

          return {
            id:       dbUser.id,
            email:    dbUser.email ?? '',
            name:     dbUser.name ?? '',
            role:     'USER',
            userId:   dbUser.id,
            userTier: dbUser.tier,
          }
        } catch {
          return null
        }
      },
    }),

    // ── Google Native (Capacitor merchant app) ───────────
    CredentialsProvider({
      id:   'google-native-merchant',
      name: 'Google Native Merchant',
      credentials: {
        idToken:    { type: 'text' },
        merchantId: { type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.idToken) return null
        try {
          const ticket = await googleClient.verifyIdToken({
            idToken:  credentials.idToken,
            audience: process.env.GOOGLE_CLIENT_ID!,
          })
          const payload = ticket.getPayload()
          if (!payload?.email) return null

          const email      = payload.email.toLowerCase()
          const merchantId = credentials.merchantId || null

          const where = merchantId
            ? { email, merchantId, isActive: true }
            : { email, isActive: true }

          const users = await prisma.merchantUser.findMany({
            where,
            select: {
              id:         true,
              email:      true,
              name:       true,
              role:       true,
              merchantId: true,
              merchant: {
                select: { status: true, country: true, currency: true },
              },
            },
          })

          if (users.length === 0) return null
          if (users.length > 1 && !merchantId) return null

          const mu = users[0]
          await prisma.merchantUser.update({
            where: { id: mu.id },
            data:  { lastLoginAt: new Date() },
          })

          return {
            id:             mu.id,
            email:          mu.email,
            name:           mu.name ?? payload.name ?? '',
            role:           'MERCHANT',
            merchantUserId: mu.id,
            merchantId:     mu.merchantId,
            merchantRole:   mu.role,
            status:         mu.merchant.status,
            country:        mu.merchant.country,
            currency:       mu.merchant.currency,
          }
        } catch {
          return null
        }
      },
    }),

    // ── Apple Native (Capacitor merchant app) ────────────
    // MerchantUser accounts are owner-provisioned (no self-registration), so
    // unlike `apple-native` this never creates a new row — it only matches an
    // existing staff account, either by a previously-linked `appleId` (repeat
    // sign-in, no email in token) or by `email` (first sign-in, email present —
    // same email the owner used to create the account), and links `appleId`
    // on first match.
    CredentialsProvider({
      id:   'apple-native-merchant',
      name: 'Apple Native Merchant',
      credentials: {
        idToken:    { type: 'text' },
        merchantId: { type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.idToken) return null
        try {
          const payload    = await verifyAppleIdToken(credentials.idToken, process.env.APPLE_MERCHANT_APP_BUNDLE_ID)
          const email      = payload.email?.toLowerCase()
          const merchantId = credentials.merchantId || null

          let users = await prisma.merchantUser.findMany({
            where: {
              appleId:  payload.sub,
              isActive: true,
              ...(merchantId ? { merchantId } : {}),
            },
            select: {
              id: true, email: true, name: true, role: true, merchantId: true,
              merchant: { select: { status: true, country: true, currency: true } },
            },
          })

          if (users.length === 0 && email) {
            users = await prisma.merchantUser.findMany({
              where: {
                email,
                isActive: true,
                ...(merchantId ? { merchantId } : {}),
              },
              select: {
                id: true, email: true, name: true, role: true, merchantId: true,
                merchant: { select: { status: true, country: true, currency: true } },
              },
            })
          }

          if (users.length === 0) return null
          if (users.length > 1 && !merchantId) return null

          const mu = users[0]
          await prisma.merchantUser.update({
            where: { id: mu.id },
            data:  { lastLoginAt: new Date(), appleId: payload.sub },
          }).catch(() => {})

          return {
            id:             mu.id,
            email:          mu.email,
            name:           mu.name ?? '',
            role:           'MERCHANT',
            merchantUserId: mu.id,
            merchantId:     mu.merchantId,
            merchantRole:   mu.role,
            status:         mu.merchant.status,
            country:        mu.merchant.country,
            currency:       mu.merchant.currency,
          }
        } catch {
          return null
        }
      },
    }),

    // ── Merchant Staff login (v11) ───────────────────────
    // Queries merchant_users table (OWNER / MANAGER / CASHIER).
    // Multi-store: if email maps to >1 store and no merchantId provided,
    // returns error 'MULTI_STORE' — frontend shows store selector.
    CredentialsProvider({
      id:   'merchant-credentials',
      name: 'Merchant',
      credentials: {
        email:      { label: 'Email',      type: 'email'    },
        password:   { label: 'Password',   type: 'password' },
        merchantId: { label: 'MerchantId', type: 'text'     }, // optional — for multi-store
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const email      = credentials.email.toLowerCase()
        const merchantId = credentials.merchantId || null

        //console.log('[merchant-auth] attempting login:', { email, merchantId })

        // Build query — if merchantId provided, target that store specifically
        const where = merchantId
          ? { email, merchantId, isActive: true }
          : { email, isActive: true }

        const users = await prisma.merchantUser.findMany({
          where,
          select: {
            id:           true,
            email:        true,
            name:         true,
            passwordHash: true,
            role:         true,
            merchantId:   true,
            merchant: {
              select: {
                status:    true,
                country:   true,
                currency:  true,
                storeName: true,
              },
            },
          },
        })

        if (users.length === 0) return null

        // Verify password
        const valid = await bcrypt.compare(credentials.password, users[0].passwordHash)
        if (!valid) return null

        // Multiple stores and no merchantId specified — signal frontend to show selector
        if (users.length > 1 && !merchantId) {
          // NextAuth doesn't support throwing custom errors from authorize.
          // Return null here — frontend detects failure and calls
          // /api/merchants/stores-by-email to get the store list.
          // The stores-by-email route verifies password independently.
          return null
        }

        const mu = users[0]

        // Update last login
        await prisma.merchantUser.update({
          where: { id: mu.id },
          data:  { lastLoginAt: new Date() },
        })

        return {
          id:             mu.id,
          email:          mu.email,
          name:           mu.name,
          role:           'MERCHANT',
          merchantUserId: mu.id,
          merchantId:     mu.merchantId,
          merchantRole:   mu.role,
          status:         mu.merchant.status,
          country:        mu.merchant.country,
          currency:       mu.merchant.currency,
        }
      },
    }),

    // ── Admin login ──────────────────────────────────────
    CredentialsProvider({
      id:   'admin-credentials',
      name: 'Admin',
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const admin = await prisma.admin.findUnique({
          where:  { email: credentials.email },
          select: {
            id:           true,
            email:        true,
            name:         true,
            role:         true,
            isActive:     true,
            passwordHash: true,
          },
        })

        if (!admin || !admin.isActive) return null
        const valid = await bcrypt.compare(credentials.password, admin.passwordHash)
        if (!valid) return null

        await prisma.admin.update({
          where: { id: admin.id },
          data:  { lastLoginAt: new Date() },
        })

        return {
          id:      admin.id,
          email:   admin.email,
          name:    admin.name,
          role:    admin.role,
          adminId: admin.id,
        }
      },
    }),

    // ── User login ───────────────────────────────────────
    CredentialsProvider({
      id:   'user-credentials',
      name: 'User',
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await prisma.user.findUnique({
          where:  { email: credentials.email },
          select: {
            id:           true,
            email:        true,
            name:         true,
            avatarUrl:    true,
            passwordHash: true,
            tier:         true,
          },
        })

        if (!user || !user.passwordHash) return null
        const valid = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!valid) return null

        return {
          id:       user.id,
          email:    user.email ?? '',
          name:     user.name  ?? '',
          image:    user.avatarUrl ?? null,
          role:     'USER',
          userId:   user.id,
          userTier: user.tier,
        }
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, account }) {
      // Google sign-in: upsert user record and stamp role/userId
      if (account?.provider === 'google' && token.email) {
        const dbUser = await prisma.user.upsert({
          where:  { email: token.email },
          update: { name: token.name ?? undefined, avatarUrl: token.picture ?? undefined },
          create: {
            email:     token.email,
            name:      token.name ?? token.email.split('@')[0],
            avatarUrl: token.picture ?? null,
            tier:      'STARTER',
          },
          select: { id: true, tier: true },
        })
        token.role     = 'USER'
        token.userId   = dbUser.id
        token.userTier = dbUser.tier
      }

      if (user) {
        token.role = (user as any).role

        if ((user as any).role === 'MERCHANT') {
          token.merchantUserId = (user as any).merchantUserId
          token.merchantId     = (user as any).merchantId
          token.merchantRole   = (user as any).merchantRole
          token.status         = (user as any).status
          token.country        = (user as any).country
          token.currency       = (user as any).currency
        }

        if ((user as any).role === 'ADMIN' || (user as any).role === 'SUPERADMIN') {
          token.adminId = (user as any).adminId
        }

        if ((user as any).role === 'USER') {
          token.userId   = (user as any).userId
          token.userTier = (user as any).userTier
        }
      }
      return token
    },

    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role

        if (token.role === 'MERCHANT') {
          (session.user as any).merchantUserId = token.merchantUserId
          ;(session.user as any).merchantId    = token.merchantId
          ;(session.user as any).merchantRole  = token.merchantRole
          ;(session.user as any).status        = token.status
          ;(session.user as any).country       = token.country
          ;(session.user as any).currency      = token.currency
        }

        if (token.role === 'ADMIN' || token.role === 'SUPERADMIN') {
          (session.user as any).adminId = token.adminId
        }

        if (token.role === 'USER') {
          (session.user as any).userId    = token.userId
          ;(session.user as any).userTier = token.userTier
        }
      }
      return session
    },
  },

  pages: {
    signIn: '/user/login',
  },

  session: {
    strategy: 'jwt',
    maxAge:   30 * 24 * 60 * 60,
  },


  secret: process.env.NEXTAUTH_SECRET,
}
