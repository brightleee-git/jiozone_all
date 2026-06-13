type Lang = 'en' | 'zh' | 'ms'

const content = {
  en: {
    subject:    (name: string) => `🎉 ${name} is approved on jio.zone!`,
    title:      '🎉 Your store is approved!',
    body:       (name: string) => `Congratulations! <strong>${name}</strong> has been approved and is now live on jio.zone.`,
    trialTitle: 'Your 60-day Free Trial includes:',
    features:   ['Customer check-in QR', 'Referral coupon sharing', 'VIP loyalty tiers', 'Customer reports & analytics'],
    cta:        'Go to Dashboard →',
    footer:     'Questions? WhatsApp us or reply to this email.',
  },
  zh: {
    subject:    (name: string) => `🎉 ${name} 已在 jio.zone 获批！`,
    title:      '🎉 您的店铺已获批准！',
    body:       (name: string) => `恭喜！<strong>${name}</strong> 已获批准，现已在 jio.zone 上线。`,
    trialTitle: '您的60天免费试用包含：',
    features:   ['顾客签到 QR 码', '推荐优惠券分享', 'VIP 会员等级', '顾客报告与分析'],
    cta:        '前往后台 →',
    footer:     '有疑问？请 WhatsApp 我们或回复此邮件。',
  },
  ms: {
    subject:    (name: string) => `🎉 ${name} telah diluluskan di jio.zone!`,
    title:      '🎉 Kedai anda telah diluluskan!',
    body:       (name: string) => `Tahniah! <strong>${name}</strong> telah diluluskan dan kini tersedia di jio.zone.`,
    trialTitle: 'Percubaan Percuma 60 hari anda termasuk:',
    features:   ['QR daftar masuk pelanggan', 'Perkongsian kupon rujukan', 'Tahap kesetiaan VIP', 'Laporan & analitik pelanggan'],
    cta:        'Pergi ke Papan Pemuka →',
    footer:     'Ada soalan? WhatsApp kami atau balas e-mel ini.',
  },
}

export function merchantApprovedEmail(storeName: string, lang: Lang = 'en') {
  const c = content[lang]
  return {
    subject: c.subject(storeName),
    html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:40px 20px;">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
  <tr><td style="background:#1D9E75;padding:32px 40px;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:#fff;letter-spacing:-0.5px;">jio.zone</div>
  </td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:600;color:#111827;">${c.title}</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#6b7280;line-height:1.6;">${c.body(storeName)}</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;margin-bottom:28px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#166534;text-transform:uppercase;letter-spacing:0.5px;">${c.trialTitle}</p>
        ${c.features.map(f => `<p style="margin:4px 0;font-size:14px;color:#15803d;">✓ &nbsp;${f}</p>`).join('')}
      </td></tr>
    </table>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://jio.zone/merchant/dashboard" style="display:inline-block;background:#1D9E75;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">${c.cta}</a>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 40px;border-top:1px solid #f3f4f6;text-align:center;">
    <p style="margin:0;font-size:12px;color:#9ca3af;">${c.footer}<br>© 2026 jio.zone · Mount Austin & Austin Crest, Johor Bahru</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`,
  }
}
