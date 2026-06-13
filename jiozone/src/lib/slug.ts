// src/lib/slug.ts
import { prisma } from '@/lib/prisma'

export function toSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
}

export async function generateUniqueSlug(
  storeName: string,
  excludeMerchantId?: string,
): Promise<string> {
  const base = toSlug(storeName) || 'store'

  const RESERVED = new Set([
    'merchant', 'admin', 'api', 'store', 's', 'about',
    'login', 'register', 'reset-password', 'dashboard',
    'privacy', 'terms', 'help', 'support', 'contact',
    'jio', 'jiozone', 'app', 'scan', 'checkin',
  ])

  if (RESERVED.has(base)) {
    return generateUniqueSlug(`${storeName}-store`, excludeMerchantId)
  }

  let slug = base
  let counter = 2

  while (true) {
    const existing = await prisma.merchant.findUnique({
      where: { slug },
      select: { id: true },
    })
    if (!existing || existing.id === excludeMerchantId) return slug
    slug = `${base}-${counter}`
    counter++
  }
}
