export type NotificationEvent =
  | 'SCAN_SUCCESS'
  | 'COUPON_RECEIVED'
  | 'COUPON_EXPIRING'
  | 'COUPON_CLAIMED'
  | 'POINTS_EXPIRING'
  | 'TIER_UPGRADED'
  | 'LOW_CREDIT'
  | 'NEW_SCAN'
  | 'REFERRAL_EARNED'

export type NotificationTarget =
  | { type: 'user';         userId: string }
  | { type: 'merchantUser'; merchantUserId: string; merchantId: string }

export interface NotificationData {
  points?:        number
  storeName?:     string
  couponName?:    string
  expiresAt?:     string
  newTier?:       string
  balance?:       number
  customerName?:  string
  amount?:        number
  discountPct?:   number
  referralAmt?:   number
  scenario?:      string   // PEAK | NORMAL | QUIET
  couponUsed?:    boolean
}
