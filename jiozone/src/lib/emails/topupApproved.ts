// src/lib/emails/topupApproved.ts
// Sent to merchant when admin approves their credit top-up request

type Lang = 'en' | 'zh' | 'ms'

const content = {
  en: {
    subject:     (invoiceNo: string) => `✅ Credits added — ${invoiceNo}`,
    title:       'Promotion Credits Added',
    body:        (name: string, amount: number) =>
      `Great news! Your credit top-up for <strong>${name}</strong> has been approved. <strong>RM ${amount.toFixed(2)}</strong> Promotion Credits have been added to your account.`,
    detailLabel: 'TRANSACTION DETAILS',
    invoice:     'Invoice',
    credits:     'Credits added',
    cta:         'View Credit Balance →',
    note:        'Your coupons are now active. Customers can start sharing and earning referral rewards.',
    footer:      'Questions? WhatsApp us or reply to this email.',
  },
  zh: {
    subject:     (invoiceNo: string) => `✅ 积分已到账 — ${invoiceNo}`,
    title:       '推广积分已到账',
    body:        (name: string, amount: number) =>
      `好消息！<strong>${name}</strong> 的充值申请已获批准，<strong>RM ${amount.toFixed(2)}</strong> 推广积分已添加至您的账户。`,
    detailLabel: '交易详情',
    invoice:     '发票号码',
    credits:     '已添加积分',
    cta:         '查看积分余额 →',
    note:        '您的优惠券现已激活，顾客可以开始分享并赚取推荐奖励。',
    footer:      '有疑问？请 WhatsApp 我们或回复此邮件。',
  },
  ms: {
    subject:     (invoiceNo: string) => `✅ Kredit ditambah — ${invoiceNo}`,
    title:       'Kredit Promosi Ditambah',
    body:        (name: string, amount: number) =>
      `Berita baik! Top-up kredit untuk <strong>${name}</strong> telah diluluskan. <strong>RM ${amount.toFixed(2)}</strong> Kredit Promosi telah ditambah ke akaun anda.`,
    detailLabel: 'BUTIRAN TRANSAKSI',
    invoice:     'Invois',
    credits:     'Kredit ditambah',
    cta:         'Lihat Baki Kredit →',
    note:        'Kupon anda kini aktif. Pelanggan boleh mula berkongsi dan mendapat ganjaran rujukan.',
    footer:      'Ada soalan? WhatsApp kami atau balas e-mel ini.',
  },
}

export function topupApprovedEmail(
  storeName:  string,
  invoiceNo:  string,
  amount:     number,
  lang:       Lang = 'en',
) {
  const c = content[lang] ?? content.en
  return {
    subject: c.subject(invoiceNo),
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
    <p style="margin:0 0 28px;font-size:15px;color:#6b7280;line-height:1.6;">${c.body(storeName, amount)}</p>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;margin-bottom:24px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 12px;font-size:12px;font-weight:600;color:#166534;text-transform:uppercase;letter-spacing:0.5px;">${c.detailLabel}</p>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#4b5563;width:45%;">${c.invoice}</td>
            <td style="padding:4px 0;font-size:13px;color:#166534;font-family:monospace;font-weight:600;">${invoiceNo}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:13px;color:#4b5563;">${c.credits}</td>
            <td style="padding:4px 0;font-size:18px;color:#166534;font-weight:700;">RM ${amount.toFixed(2)}</td>
          </tr>
        </table>
      </td></tr>
    </table>

    <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px 20px;">
      💡 ${c.note}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://jio.zone/merchant/dashboard/credit"
           style="display:inline-block;background:#1D9E75;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">
          ${c.cta}
        </a>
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
