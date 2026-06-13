// src/lib/userTiers.ts
// Portal-level user tier config (STARTER → PLATINUM).
// Drives coupon slots and per-visit share claim limits. Configurable via
// Admin > Defaults > User Tiers (stored as Lookup rows, type USER_TIER_CONFIG).

import { prisma } from '@/lib/prisma'

export type UserTierConfig = {
  tier:            string   // STARTER | BRONZE | SILVER | GOLD | PLATINUM
  tierName:        string
  minSpent:        number
  slotCount:       number
  shareClaimLimit: number
  expiryDelayDays: number
}

export const DEFAULT_USER_TIERS: UserTierConfig[] = [
  { tier: 'STARTER',  tierName: 'Starter',  minSpent: 0,    slotCount: 2, shareClaimLimit: 2, expiryDelayDays: 30 },
  { tier: 'BRONZE',   tierName: 'Bronze',   minSpent: 200,  slotCount: 3, shareClaimLimit: 3, expiryDelayDays: 30 },
  { tier: 'SILVER',   tierName: 'Silver',   minSpent: 500,  slotCount: 4, shareClaimLimit: 4, expiryDelayDays: 30 },
  { tier: 'GOLD',     tierName: 'Gold',     minSpent: 1000, slotCount: 5, shareClaimLimit: 5, expiryDelayDays: 25 },
  { tier: 'PLATINUM', tierName: 'Platinum', minSpent: 3000, slotCount: 6, shareClaimLimit: 6, expiryDelayDays: 20 },
]

export async function getUserTierConfigs(): Promise<UserTierConfig[]> {
  const rows = await prisma.lookup.findMany({
    where:   { type: 'USER_TIER_CONFIG', country: 'MY', lang: 'en', isActive: true },
    orderBy: { sortOrder: 'asc' },
  })
  if (rows.length === 0) return DEFAULT_USER_TIERS
  try {
    return rows.map(r => JSON.parse(r.name) as UserTierConfig)
  } catch {
    return DEFAULT_USER_TIERS
  }
}

// Highest tier whose minSpent threshold is met by totalSpent.
export function computeTierForSpend(totalSpent: number, configs: UserTierConfig[]): UserTierConfig {
  const sorted = [...configs].sort((a, b) => a.minSpent - b.minSpent)
  let result = sorted[0] ?? DEFAULT_USER_TIERS[0]
  for (const c of sorted) {
    if (totalSpent >= c.minSpent) result = c
  }
  return result
}
