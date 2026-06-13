// src/app/[slug]/page.tsx
import { notFound } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'
import { prisma } from '@/lib/prisma'
import StorePageClient, { type ClaimInfo, type ScheduleGrid, type OccupiedSlot } from './StorePageClient'

interface Props {
  params:       Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

// ─── Schedule grid helpers ────────────────────────────────

type ScheduleRow = { scheduleType: string; dayOfWeek: number; hourSlot: number; scenarioType: string }

const DOW_NAME: Record<number, string> = {
  1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 0: 'Sun', 99: 'PH',
}

function buildScheduleGrid(
  rows:      ScheduleRow[],
  allDows:   number[],
  peakPct:   number,
  normalPct: number,
  quietPct:  number,
): ScheduleGrid | null {
  if (rows.length === 0) return null

  const pct = (s: string): number =>
    s === 'PEAK' ? peakPct : s === 'QUIET' ? quietPct : normalPct

  // Build day -> hour -> scenario map
  const dayHourMap = new Map<number, Map<number, string>>()
  for (const r of rows) {
    if (!dayHourMap.has(r.dayOfWeek)) dayHourMap.set(r.dayOfWeek, new Map())
    dayHourMap.get(r.dayOfWeek)!.set(r.hourSlot, r.scenarioType)
  }

  // Filter to days that actually have schedule data (in original order)
  const presentDows = allDows.filter(d => dayHourMap.has(d))
  if (presentDows.length === 0) return null

  // Include all hours where at least one day is open (non-CLOSED).
  // This preserves CLOSED cells mid-schedule (e.g. lunch break) while trimming
  // the irrelevant all-CLOSED hours at the edges of the day.
  const activeHours: number[] = []
  for (let h = 0; h < 24; h++) {
    const anyOpen = presentDows.some(dow => {
      const scenario = dayHourMap.get(dow)?.get(h)
      return scenario && scenario !== 'CLOSED'
    })
    if (anyOpen) activeHours.push(h)
  }
  if (activeHours.length === 0) return null

  return {
    days: presentDows.map(d => DOW_NAME[d]),
    rows: activeHours.map(hour => ({
      hour,
      cells: presentDows.map(dow => {
        const scenario = dayHourMap.get(dow)?.get(hour) ?? 'CLOSED'
        return {
          scenario: scenario as 'PEAK' | 'NORMAL' | 'QUIET' | 'CLOSED',
          discountPct: scenario === 'CLOSED' ? 0 : pct(scenario),
        }
      }),
    })),
  }
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const merchant = await prisma.merchant.findUnique({
    where:  { slug },
    select: { storeName: true, descriptionEn: true, photos: { where: { type: 'BANNER' }, take: 1 } },
  })
  if (!merchant) return {}
  return {
    title:       `${merchant.storeName} | jio.zone`,
    description: merchant.descriptionEn ?? `Visit ${merchant.storeName} on jio.zone`,
    openGraph: {
      title:  merchant.storeName,
      images: merchant.photos[0]?.url ? [merchant.photos[0].url] : [],
    },
  }
}

export default async function StorePage({ params, searchParams }: Props) {
  const { slug }    = await params
  const spRaw       = await searchParams
  const ref: string | undefined =
    typeof spRaw.ref === 'string'   ? spRaw.ref       :
    Array.isArray(spRaw.ref)        ? spRaw.ref[0]    :
    undefined

  const merchant = await prisma.merchant.findUnique({
    where:  { slug },
    select: {
      id:             true,
      slug:           true,
      storeName:      true,
      storeNameZh:    true,
      storeNameMs:    true,
      category:       true,
      subCategory:    true,
      address:        true,
      city:           true,
      state:          true,
      descriptionEn:  true,
      descriptionZh:  true,
      descriptionMs:  true,
      businessHours:  true,
      halalStatus:    true,
      contactNumber:  true,
      whatsappNumber: true,
      preferredLang:  true,
      status:         true,
      photos: {
        select:  { url: true, type: true, isCover: true, order: true },
        orderBy: { order: 'asc' },
      },
    },
  })

  if (!merchant || merchant.status !== 'ACTIVE') notFound()

  const session     = await getServerSession(authOptions)
  const sessionUser = session?.user as any
  const isOwner     = sessionUser?.merchantId === merchant.id

  // Check if logged-in user is a customer of this merchant
  const userId     = sessionUser?.role === 'USER' ? (sessionUser?.userId ?? null) : null
  const isCustomer = userId
    ? !!(await prisma.merchantCustomer.findUnique({
        where: { merchantId_userId: { merchantId: merchant.id, userId } },
      }))
    : false

  // ── Claim info (when ?ref= is present) ────────────────────
  let claimInfo: ClaimInfo | null = null

  if (ref && ref.length > 0) {
    // Run independent lookups in parallel
    const [sharer, sharerCustomer] = await Promise.all([
      prisma.user.findUnique({
        where:  { id: ref },
        select: { id: true, name: true },
      }),
      prisma.merchantCustomer.findUnique({
        where:   { merchantId_userId: { merchantId: merchant.id, userId: ref } },
        include: { user: { select: { tier: true } } },
      }),
    ])

    if (sharer && sharerCustomer && sharerCustomer.visitCount > 0) {
      // Run tier config + coupon settings + schedule in parallel
      const [tierConfigRow, couponSettingsRow, scheduleRows] = await Promise.all([
        prisma.lookup.findUnique({
          where: {
            type_code_country_lang: {
              type:    'USER_TIER_CONFIG',
              code:    sharerCustomer.user.tier,
              country: 'MY',
              lang:    'en',
            },
          },
          select: { name: true },
        }),
        prisma.lookup.findFirst({
          where:  { type: 'MERCHANT_COUPON_SETTINGS', code: merchant.id, isActive: true },
          select: { name: true },
        }),
        prisma.merchantSchedule.findMany({
          where:   { merchantId: merchant.id },   // fetch WEEKDAY + WEEKEND_PH
          select:  { scheduleType: true, dayOfWeek: true, hourSlot: true, scenarioType: true },
        }),
      ])

      const shareClaimLimit: number = tierConfigRow
        ? ((JSON.parse(tierConfigRow.name).shareClaimLimit as number) ?? 2)
        : 2

      const totalAllowed = sharerCustomer.visitCount * shareClaimLimit

      // Coupon discount rates from merchant coupon settings
      const couponCfg = couponSettingsRow?.name
        ? (() => { try { return JSON.parse(couponSettingsRow.name) } catch { return null } })()
        : null
      const peakPctVal   = couponCfg?.peakPct   ?? 0
      const normalPctVal = couponCfg?.normalPct  ?? 10
      const quietPctVal  = couponCfg?.quietPct   ?? 15
      const maxDiscount  = Math.max(peakPctVal, normalPctVal, quietPctVal)

      // ── Build per-tab schedule grids (weekday + weekend/PH) ──
      const weekdayRows = scheduleRows.filter(r => r.scheduleType === 'WEEKDAY')
      const weekendRows = scheduleRows.filter(r => r.scheduleType === 'WEEKEND_PH')
      const scheduleWeekday = buildScheduleGrid(weekdayRows, [1,2,3,4,5], peakPctVal, normalPctVal, quietPctVal)
      const scheduleWeekend = buildScheduleGrid(weekendRows, [6,0,99],    peakPctVal, normalPctVal, quietPctVal)

      let state:         ClaimInfo['state'] = 'not_logged_in'
      let slots:         ClaimInfo['slots'] = null
      let occupiedSlots: OccupiedSlot[]     = []

      if (userId) {
        if (userId === ref) {
          state = 'own_link'
        } else {
          // Run buyer-specific checks in parallel.
          // Replace the plain usedSlots count with a findMany so we can show
          // what's in each slot visually — length gives us usedSlots for free.
          const [claimedCount, alreadyClaimed, buyer, existingCoupons] = await Promise.all([
            prisma.coupon.count({
              where: { sharerId: ref, merchantId: merchant.id, buyerId: { not: null } },
            }),
            prisma.coupon.findFirst({
              where:  { sharerId: ref, merchantId: merchant.id, buyerId: userId, status: 'ACTIVE' },
              select: { id: true },
            }),
            prisma.user.findUnique({
              where:  { id: userId },
              select: { couponSlots: true },
            }),
            prisma.coupon.findMany({
              where: {
                buyerId: userId,
                OR: [
                  { status: 'ACTIVE' },
                  { status: 'EXPIRED', slotDisabledUntil: { gt: new Date() } },
                ],
              },
              select: {
                discountPct: true,
                merchant: {
                  select: {
                    storeName: true,
                    photos: { where: { type: 'LOGO' }, take: 1, select: { url: true } },
                  },
                },
              },
              orderBy: { createdAt: 'asc' },
            }),
          ])

          const couponSlots = buyer?.couponSlots ?? 2
          const usedSlots   = existingCoupons.length
          slots         = { total: couponSlots, used: usedSlots }
          occupiedSlots = existingCoupons.map(c => ({
            merchantName: c.merchant.storeName,
            logoUrl:      c.merchant.photos[0]?.url ?? null,
            discountPct:  c.discountPct,
          }))

          if (alreadyClaimed) {
            state = 'already_claimed'
          } else if (claimedCount >= totalAllowed) {
            state = 'share_limit'
          } else if (usedSlots >= couponSlots) {
            state = 'slots_full'
          } else {
            state = 'eligible'
          }
        }
      }

      claimInfo = {
        sharerId:         sharer.id,
        sharerName:       sharer.name ?? '?',
        maxDiscount,
        peakPct:          peakPctVal,
        normalPct:        normalPctVal,
        quietPct:         quietPctVal,
        scheduleWeekday,
        scheduleWeekend,
        slots,
        occupiedSlots,
        state,
      }
    }
  }

  const logoPhoto     = merchant.photos.find(p => p.type === 'LOGO')
  const bannerPhoto   = merchant.photos.find(p => p.type === 'BANNER')
  const galleryPhotos = merchant.photos.filter(p => p.type === 'GALLERY')

  return (
    <StorePageClient
      userId={userId}
      isCustomer={isCustomer}
      claimInfo={claimInfo}
      merchant={{
        id:             merchant.id,
        slug:           merchant.slug,
        storeName:      merchant.storeName,
        storeNameZh:    merchant.storeNameZh,
        storeNameMs:    merchant.storeNameMs,
        category:       merchant.category,
        subCategory:    merchant.subCategory,
        address:        merchant.address,
        city:           merchant.city,
        state:          merchant.state,
        descriptionEn:  merchant.descriptionEn,
        descriptionZh:  merchant.descriptionZh,
        descriptionMs:  merchant.descriptionMs,
        businessHours:  merchant.businessHours,
        halalStatus:    merchant.halalStatus,
        contactNumber:  merchant.contactNumber,
        whatsappNumber: merchant.whatsappNumber,
        preferredLang:  merchant.preferredLang,
        logoUrl:        logoPhoto?.url    ?? null,
        bannerUrl:      bannerPhoto?.url  ?? null,
        galleryUrls:    galleryPhotos.map(p => p.url),
      }}
      isOwner={isOwner}
    />
  )
}
