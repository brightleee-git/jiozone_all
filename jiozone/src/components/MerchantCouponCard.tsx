'use client'

import { Ticket } from 'lucide-react'

export interface MerchantCouponCardProps {
  merchantName: string
  logoUrl:      string | null
  discountPct:  number
  /**
   * preview – larger card shown as the coupon being offered (top of claim panel)
   * slot    – compact card shown inside an occupied coupon slot
   */
  variant?:  'preview' | 'slot'
  className?: string
}

export function MerchantCouponCard({
  merchantName,
  logoUrl,
  discountPct,
  variant = 'preview',
  className = '',
}: MerchantCouponCardProps) {
  const isSlot = variant === 'slot'

  return (
    <div className={`flex items-center gap-3 ${isSlot ? 'px-2.5 py-2' : 'px-3 py-2.5'} ${className}`}>
      <div
        className={`${isSlot ? 'w-8 h-8' : 'w-10 h-10'} rounded-full flex-shrink-0 overflow-hidden bg-gray-100 border border-gray-200`}
      >
        {logoUrl ? (
          <img src={logoUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-bold text-gray-400 text-sm">
            {merchantName[0]}
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className={`font-semibold text-gray-800 truncate ${isSlot ? 'text-[11px]' : 'text-sm'}`}>
          {merchantName}
        </p>
        <p className={`text-jio-blue font-medium mt-0.5 ${isSlot ? 'text-[10px]' : 'text-xs'}`}>
          {discountPct}% off coupon
        </p>
      </div>

      {!isSlot && (
        <span className="flex-shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-jio-blue bg-jio-blue/10 px-2 py-1 rounded-lg">
          <Ticket className="w-3 h-3" />
          {discountPct}%
        </span>
      )}
    </div>
  )
}
