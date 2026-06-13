// src/lib/discount.ts
// Core discount calculation logic for jio.zone
// Used by: /api/pay/request, /api/merchant/confirm, /pay/[merchantRef]
//
// Flow:
//   1. isPublicHoliday()  → memory Set, O(1), no DB
//   2. getCurrentScenario() → 1 DB query (or cache hit)
//   3. getDiscountPct()   → 1 DB query (or cache hit)
//   Total: 0-2 DB queries at scan time

import { prisma } from './prisma'

// ─── Malaysia Time Helper ─────────────────────────────────
// All schedule slots are stored in MYT (UTC+8).
// Never use now.getHours() / now.getDay() on the server — Fly.io runs in UTC.

export function toMYT(date: Date = new Date()) {
  const myt = new Date(date.getTime() + 8 * 60 * 60 * 1000) // shift to UTC+8
  return {
    hour:    myt.getUTCHours(),           // 0-23 in MYT
    dow:     myt.getUTCDay(),             // 0=Sun … 6=Sat in MYT
    dateStr: myt.toISOString().slice(0, 10), // 'YYYY-MM-DD' in MYT
  }
}

// ─── Public Holiday Cache ─────────────────────────────────
// Loaded once from DB, stays in memory.
// Admin runs clearPHCache() after updating holidays in Lookup table.

let PH_SET: Set<string> | null = null

export async function isPublicHoliday(
  date: Date,
  country = 'MY'
): Promise<boolean> {
  if (!PH_SET) {
    const holidays = await prisma.lookup.findMany({
      where:  { type: 'PUBLIC_HOLIDAY', country, isActive: true },
      select: { code: true },
    })
    PH_SET = new Set(holidays.map(h => h.code))
  }
  const { dateStr } = toMYT(date)   // must use MYT date, not UTC
  return PH_SET.has(dateStr)
}

export function clearPHCache() {
  PH_SET = null
}

// ─── Scenario Lookup ──────────────────────────────────────
// Given a merchant + datetime, return the current scenario.
// Uses the visual weekly grid (MerchantSchedule).
//
// Returns null if merchant hasn't set up a schedule yet.
// Caller should fallback to defaultDiscount in that case.

export async function getCurrentScenario(
  merchantId: string,
  now: Date = new Date()
): Promise<'PEAK' | 'NORMAL' | 'QUIET' | null> {
  const isPH          = await isPublicHoliday(now)
  const { dow, hour } = toMYT(now)  // always MYT — never server local time

  // Determine schedule type and day_of_week
  let scheduleType: string
  let dayOfWeek: number

  if (isPH) {
    scheduleType = 'WEEKEND_PH'
    dayOfWeek    = 99 // special PH slot
  } else if (dow === 0 || dow === 6) {
    scheduleType = 'WEEKEND_PH'
    dayOfWeek    = dow // 0=Sun, 6=Sat
  } else {
    scheduleType = 'WEEKDAY'
    dayOfWeek    = dow // 1-5
  }

  const slot = await prisma.merchantSchedule.findUnique({
    where: {
      merchantId_scheduleType_dayOfWeek_hourSlot: {
        merchantId,
        scheduleType,
        dayOfWeek,
        hourSlot: hour,
      },
    },
    select: { scenarioType: true },
  })

  const scenario = slot?.scenarioType
  return (!scenario || scenario === 'CLOSED') ? null : scenario
}

// ─── Discount Lookup ──────────────────────────────────────
// Given scenario + VIP tier, return the discount %.
// Uses MerchantDiscountMatrix.

export async function getDiscountPct(
  merchantId: string,
  scenario:   'PEAK' | 'NORMAL' | 'QUIET',
  vipTierId:  string | null
): Promise<number> {
  const row = await prisma.merchantDiscountMatrix.findFirst({
    where:  { merchantId, vipTierId: vipTierId ?? null },
    select: { peakPct: true, normalPct: true, quietPct: true },
  })

  if (!row) return 0

  switch (scenario) {
    case 'PEAK':   return row.peakPct
    case 'NORMAL': return row.normalPct
    case 'QUIET':  return row.quietPct
  }
}

// ─── Full Discount Resolution ─────────────────────────────
// Main function called at scan time.
// Returns everything needed to display and confirm a purchase.

export interface DiscountResolution {
  scenario:        'PEAK' | 'NORMAL' | 'QUIET' | null
  discountPct:     number
  discountSource:  'SCENARIO_MATRIX' | 'COUPON' | 'NONE'
  hasSchedule:     boolean // false if merchant hasn't set up schedule
  // For "next quiet hour" display on user page
  nextQuietSlot?:  { hour: number; label: string }
}

export async function resolveDiscount(
  merchantId:   string,
  vipTierId:    string | null,
  hasCoupon:    boolean,
  couponPct:    number = 0,
  now:          Date = new Date(),
  merchantDefaultDiscount: number = 0
): Promise<DiscountResolution> {

  // 1. Get current scenario from schedule
  const scenario = await getCurrentScenario(merchantId, now)

  // 2. No schedule set → fallback
  if (!scenario) {
    if (hasCoupon && couponPct > 0) {
      return {
        scenario:       null,
        discountPct:    couponPct,
        discountSource: 'COUPON',
        hasSchedule:    false,
      }
    }
    // Legacy fallback: use merchant defaultDiscount if VIP
    if (vipTierId && merchantDefaultDiscount > 0) {
      return {
        scenario:       null,
        discountPct:    merchantDefaultDiscount,
        discountSource: 'SCENARIO_MATRIX',
        hasSchedule:    false,
      }
    }
    return {
      scenario:       null,
      discountPct:    0,
      discountSource: 'NONE',
      hasSchedule:    false,
    }
  }

  // 3. Schedule exists → get discount from matrix
  const matrixPct = await getDiscountPct(merchantId, scenario, vipTierId)

  // 4. Coupon overrides matrix (coupon follows scenario — if PEAK→0 regardless)
  //    Coupon is treated as SCENARIO_MATRIX source
  //    (coupon validity follows the scenario's discount)
  const discountPct = scenario === 'PEAK' ? 0
    : hasCoupon ? Math.max(couponPct, matrixPct) // take higher of coupon or matrix
    : matrixPct

  return {
    scenario,
    discountPct,
    discountSource: discountPct > 0
      ? (hasCoupon && couponPct >= matrixPct ? 'COUPON' : 'SCENARIO_MATRIX')
      : 'NONE',
    hasSchedule: true,
  }
}

// ─── Calculate Purchase Amounts ───────────────────────────
// Pure math, no DB calls.

export interface PurchaseAmounts {
  originalAmount: number
  discountPct:    number
  discountAmt:    number
  finalAmount:    number
  referralReward: number  // 10% of original → sharer
  serviceFee:     number  // 5%  of original → platform
  merchantNet:    number
}

export function calculateAmounts(
  originalAmount: number,
  discountPct:    number
): PurchaseAmounts {
  const discountAmt   = +(originalAmount * discountPct / 100).toFixed(2)
  const finalAmount   = +(originalAmount - discountAmt).toFixed(2)

  // Credit pool deductions only when discount is applied
  const referralReward = discountPct > 0
    ? +(originalAmount * 0.10).toFixed(2)
    : 0
  const serviceFee = discountPct > 0
    ? +(originalAmount * 0.05).toFixed(2)
    : 0
  const merchantNet = +(originalAmount - referralReward - serviceFee).toFixed(2)

  return {
    originalAmount,
    discountPct,
    discountAmt,
    finalAmount,
    referralReward,
    serviceFee,
    merchantNet,
  }
}

// ─── Next Quiet Hour ──────────────────────────────────────
// Find the next QUIET slot today/tomorrow for display on user page.
// "Next 30% off at 2:30 PM"

export async function getNextQuietSlot(
  merchantId: string,
  now:        Date = new Date()
): Promise<{ hour: number; label: string } | null> {
  const isPH              = await isPublicHoliday(now)
  const { dow, hour: currentHour } = toMYT(now)

  let scheduleType: string
  let dayOfWeek:    number

  if (isPH)            { scheduleType = 'WEEKEND_PH'; dayOfWeek = 99 }
  else if (dow === 0)  { scheduleType = 'WEEKEND_PH'; dayOfWeek = 0  }
  else if (dow === 6)  { scheduleType = 'WEEKEND_PH'; dayOfWeek = 6  }
  else                 { scheduleType = 'WEEKDAY';    dayOfWeek = dow }

  // Look for next QUIET slot after current hour today
  const slots = await prisma.merchantSchedule.findMany({
    where: {
      merchantId,
      scheduleType,
      dayOfWeek,
      scenarioType: 'QUIET',
      hourSlot:     { gt: currentHour },
    },
    orderBy: { hourSlot: 'asc' },
    take:    1,
    select:  { hourSlot: true },
  })

  if (slots.length === 0) return null

  const hour    = slots[0].hourSlot
  const period  = hour >= 12 ? 'PM' : 'AM'
  const display = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour
  return { hour, label: `${display}:00 ${period}` }
}
