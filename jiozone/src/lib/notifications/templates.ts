import type { NotificationEvent, NotificationData } from './types'

type Lang = 'en' | 'zh' | 'ms'

interface Template {
  title: Record<Lang, string>
  body:  Record<Lang, (d: NotificationData) => string>
  actionUrl?: (d: NotificationData) => string
}

const scenarioLabel: Record<string, Record<Lang, string>> = {
  PEAK:   { en: 'Peak',   zh: '高峰',   ms: 'Puncak' },
  NORMAL: { en: 'Normal', zh: '普通',   ms: 'Biasa'  },
  QUIET:  { en: 'Quiet',  zh: '优惠',   ms: 'Senyap' },
}

function scLabel(scenario: string | undefined, lang: Lang) {
  if (!scenario) return ''
  return scenarioLabel[scenario]?.[lang] ?? scenario
}

export const TEMPLATES: Record<NotificationEvent, Template> = {

  SCAN_SUCCESS: {
    title: {
      en: '✅ Payment confirmed!',
      zh: '✅ 付款成功！',
      ms: '✅ Pembayaran disahkan!',
    },
    body: {
      en: d => `Your visit at ${d.storeName ?? 'the store'} has been confirmed.${d.couponUsed ? ' Coupon applied.' : ''}`,
      zh: d => `您在 ${d.storeName ?? '商店'} 的消费已确认。${d.couponUsed ? '优惠券已使用。' : ''}`,
      ms: d => `Kunjungan anda di ${d.storeName ?? 'kedai'} telah disahkan.${d.couponUsed ? ' Kupon digunakan.' : ''}`,
    },
    actionUrl: () => '/user/dashboard/purchases',
  },

  COUPON_RECEIVED: {
    title: {
      en: '🎁 New coupon received!',
      zh: '🎁 收到新优惠券！',
      ms: '🎁 Kupon baharu diterima!',
    },
    body: {
      en: d => `"${d.couponName ?? 'A coupon'}" is now in your wallet.`,
      zh: d => `"${d.couponName ?? '优惠券'}" 已存入您的钱包。`,
      ms: d => `"${d.couponName ?? 'Kupon'}" kini dalam dompet anda.`,
    },
    actionUrl: () => '/user/coupons',
  },

  COUPON_CLAIMED: {
    title: {
      en: '🔗 Someone claimed your link!',
      zh: '🔗 有人领取了你的优惠券！',
      ms: '🔗 Seseorang menuntut pautan anda!',
    },
    body: {
      en: d => `A new customer claimed a coupon at ${d.storeName ?? 'your store'}. Bring them in to earn rewards!`,
      zh: d => `有新顾客在 ${d.storeName ?? '您的店铺'} 领取了优惠券，带他们来消费即可赚取奖励！`,
      ms: d => `Pelanggan baru menuntut kupon di ${d.storeName ?? 'kedai anda'}. Bawa mereka masuk untuk dapat ganjaran!`,
    },
    actionUrl: () => '/user/dashboard',
  },

  COUPON_EXPIRING: {
    title: {
      en: '⏰ Coupon expiring soon',
      zh: '⏰ 优惠券即将到期',
      ms: '⏰ Kupon akan tamat tempoh',
    },
    body: {
      en: d => `"${d.couponName ?? 'Your coupon'}" expires on ${d.expiresAt ?? 'soon'}. Use it before it's gone!`,
      zh: d => `"${d.couponName ?? '您的优惠券'}" 将于 ${d.expiresAt ?? '即将'} 到期，请尽快使用！`,
      ms: d => `"${d.couponName ?? 'Kupon anda'}" tamat tempoh pada ${d.expiresAt ?? 'tidak lama lagi'}. Gunakan sebelum luput!`,
    },
    actionUrl: () => '/user/coupons',
  },

  POINTS_EXPIRING: {
    title: {
      en: '⚠️ Points expiring soon',
      zh: '⚠️ 积分即将到期',
      ms: '⚠️ Mata akan tamat tempoh',
    },
    body: {
      en: d => `You have points expiring on ${d.expiresAt ?? 'soon'}. Redeem them now!`,
      zh: d => `您的积分将于 ${d.expiresAt ?? '即将'} 到期，快去兑换吧！`,
      ms: d => `Mata anda akan tamat tempoh pada ${d.expiresAt ?? 'tidak lama lagi'}. Tebus sekarang!`,
    },
    actionUrl: () => '/user/dashboard',
  },

  TIER_UPGRADED: {
    title: {
      en: '🏆 Tier upgraded!',
      zh: '🏆 会员等级提升！',
      ms: '🏆 Tahap dinaik taraf!',
    },
    body: {
      en: d => `Congratulations! You are now a ${d.newTier ?? 'higher'} member. Enjoy better rewards!`,
      zh: d => `恭喜！您已升级为 ${d.newTier ?? '更高'} 会员，享受更多优惠！`,
      ms: d => `Tahniah! Anda kini ahli ${d.newTier ?? 'lebih tinggi'}. Nikmati ganjaran lebih baik!`,
    },
    actionUrl: () => '/user/dashboard',
  },

  LOW_CREDIT: {
    title: {
      en: '⚠️ Low promotion credit',
      zh: '⚠️ 推广积分不足',
      ms: '⚠️ Kredit promosi rendah',
    },
    body: {
      en: d => `Your credit balance is RM ${d.balance?.toFixed(2) ?? '0.00'}. Top up to keep rewarding customers.`,
      zh: d => `您的积分余额为 RM ${d.balance?.toFixed(2) ?? '0.00'}，请充值以继续奖励顾客。`,
      ms: d => `Baki kredit anda ialah RM ${d.balance?.toFixed(2) ?? '0.00'}. Tambah nilai untuk terus memberi ganjaran.`,
    },
    actionUrl: () => '/merchant/dashboard/credits',
  },

  NEW_SCAN: {
    title: {
      en: '📲 New customer scan',
      zh: '📲 顾客扫码',
      ms: '📲 Imbasan pelanggan baharu',
    },
    body: {
      en: d => {
        const base = `${d.customerName ?? 'A customer'} scanned at your store`
        if (d.amount) return `${base} · RM ${d.amount.toFixed(2)}${d.discountPct ? ` · ${d.discountPct}% off` : ''}.`
        return `${base}.`
      },
      zh: d => {
        const base = `${d.customerName ?? '顾客'} 在您的店铺扫码`
        if (d.amount) return `${base} · RM ${d.amount.toFixed(2)}${d.discountPct ? ` · 折扣 ${d.discountPct}%` : ''}。`
        return `${base}。`
      },
      ms: d => {
        const base = `${d.customerName ?? 'Pelanggan'} mengimbas di kedai anda`
        if (d.amount) return `${base} · RM ${d.amount.toFixed(2)}${d.discountPct ? ` · diskaun ${d.discountPct}%` : ''}.`
        return `${base}.`
      },
    },
    actionUrl: () => '/merchant/dashboard/scan',
  },

  REFERRAL_EARNED: {
    title: {
      en: '💰 Referral reward earned!',
      zh: '💰 获得推荐奖励！',
      ms: '💰 Ganjaran rujukan diperoleh!',
    },
    body: {
      en: d => {
        const sc    = d.scenario ? ` (${scLabel(d.scenario, 'en')} period)` : ''
        const amt   = d.referralAmt != null ? ` · RM ${d.referralAmt.toFixed(2)} added to wallet` : ''
        const coupon = d.couponUsed ? ' · Coupon applied' : ''
        return `Your referral at ${d.storeName ?? 'the store'} paid off${sc}${coupon}${amt}.`
      },
      zh: d => {
        const sc    = d.scenario ? `（${scLabel(d.scenario, 'zh')}时段）` : ''
        const amt   = d.referralAmt != null ? ` · RM ${d.referralAmt.toFixed(2)} 已入账` : ''
        const coupon = d.couponUsed ? ' · 已使用优惠券' : ''
        return `您在 ${d.storeName ?? '商店'} 的推荐成功兑现${sc}${coupon}${amt}。`
      },
      ms: d => {
        const sc    = d.scenario ? ` (tempoh ${scLabel(d.scenario, 'ms')})` : ''
        const amt   = d.referralAmt != null ? ` · RM ${d.referralAmt.toFixed(2)} ditambah ke dompet` : ''
        const coupon = d.couponUsed ? ' · Kupon digunakan' : ''
        return `Rujukan anda di ${d.storeName ?? 'kedai'} berjaya${sc}${coupon}${amt}.`
      },
    },
    actionUrl: () => '/user/dashboard/earnings',
  },
}
