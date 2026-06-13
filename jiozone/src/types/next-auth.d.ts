import NextAuth from 'next-auth'
import { JWT } from 'next-auth/jwt'

declare module 'next-auth' {
  interface Session {
    user: {
      id?:        string
      email?:     string
      name?:      string
      role?:      string
      // Merchant
      merchantId?: string
      status?:     string
      country?:    string
      currency?:   string
      // Admin
      adminId?:    string
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    role?:       string
    merchantId?: string
    status?:     string
    country?:    string
    currency?:   string
    adminId?:    string
  }
}
