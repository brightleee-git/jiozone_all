import type { HalalStatus, UserTier } from '@prisma/client'

export type { HalalStatus, UserTier }

export const HALAL_LABELS: Record<HalalStatus, { en: string; zh: string; ms: string; color: string }> = {
  HALAL_MALAY_OWNER:     { en: 'Halal — Malay owner',     zh: '清真 — 马来人经营',   ms: 'Halal — pemilik Melayu',     color: 'green' },
  HALAL_NON_MALAY_OWNER: { en: 'Halal — non-Malay owner', zh: '清真 — 非马来人经营', ms: 'Halal — pemilik bukan Melayu', color: 'teal'  },
  NOT_HALAL:             { en: 'Not halal',                zh: '非清真',              ms: 'Bukan halal',                 color: 'gray'  },
}

export const TIER_CONFIG: Record<UserTier, {
  label: string; maxCoupons: number; commissionPct: number; minSpent: number
}> = {
  STARTER:  { label: 'Starter',  maxCoupons: 50,   commissionPct: 8.0,  minSpent: 0   },
  BRONZE:   { label: 'Bronze',   maxCoupons: 100,  commissionPct: 8.5,  minSpent: 50  },
  SILVER:   { label: 'Silver',   maxCoupons: 300,  commissionPct: 9.0,  minSpent: 100 },
  GOLD:     { label: 'Gold',     maxCoupons: 1000, commissionPct: 9.5,  minSpent: 200 },
  PLATINUM: { label: 'Platinum', maxCoupons: 2000, commissionPct: 10.0, minSpent: 500 },
}

export const COMMISSION_SPLIT = {
  buyerDiscount: 0.10,
  referrerComm:  0.10,
  platformFee:   0.05,
} as const
