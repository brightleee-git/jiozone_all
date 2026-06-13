type Lang = 'en' | 'zh' | 'ms'

const content = {
  en: {
    subject:     (name: string) => `Your jio.zone application update — ${name}`,
    title:       (name: string) => `Application update for ${name}`,
    body:        'Thank you for registering on jio.zone. After reviewing your application, we are unable to approve your store at this time.',
    reasonLabel: 'REASON',
    reapply:     'If you believe this is a mistake or would like to reapply, please contact us.',
    cta:         'Contact Us on WhatsApp',
    footer:      '© 2026 jio.zone · Mount Austin & Austin Crest, Johor Bahru',
  },
  zh: {
    subject:     (name: string) => `您的 jio.zone 申请更新 — ${name}`,
    title:       (name: string) => `${name} 的申请更新`,
    body:        '感谢您在 jio.zone 注册。经过审核，我们暂时无法批准您的店铺申请。',
    reasonLabel: '原因',
    reapply:     '如果您认为这是一个错误或想重新申请，请联系我们。',
    cta:         '通过 WhatsApp 联系我们',
    footer:      '© 2026 jio.zone · Mount Austin & Austin Crest, Johor Bahru',
  },
  ms: {
    subject:     (name: string) => `Kemas kini permohonan jio.zone anda — ${name}`,
    title:       (name: string) => `Kemas kini permohonan untuk ${name}`,
    body:        'Terima kasih kerana mendaftar di jio.zone. Setelah menyemak permohonan anda, kami tidak dapat meluluskan kedai anda pada masa ini.',
    reasonLabel: 'SEBAB',
    reapply:     'Jika anda rasa ini adalah kesilapan atau ingin memohon semula, sila hubungi kami.',
    cta:         'Hubungi Kami melalui WhatsApp',
    footer:      '© 2026 jio.zone · Mount Austin & Austin Crest, Johor Bahru',
  },
}

export function merchantRejectedEmail(storeName: string, reason?: string, lang: Lang = 'en') {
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
  <tr><td style="background:#111827;padding:32px 40px;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:#fff;letter-spacing:-0.5px;">jio.zone</div>
  </td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:600;color:#111827;">${c.title(storeName)}</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#6b7280;line-height:1.6;">${c.body}</p>
    ${reason ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;margin-bottom:28px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#991b1b;text-transform:uppercase;letter-spacing:0.5px;">${c.reasonLabel}</p>
        <p style="margin:0;font-size:14px;color:#7f1d1d;line-height:1.6;">${reason}</p>
      </td></tr>
    </table>` : ''}
    <p style="margin:0 0 24px;font-size:15px;color:#6b7280;line-height:1.6;">${c.reapply}</p>
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://wa.me/60XXXXXXXXX" style="display:inline-block;background:#111827;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">${c.cta}</a>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 40px;border-top:1px solid #f3f4f6;text-align:center;">
    <p style="margin:0;font-size:12px;color:#9ca3af;">${c.footer}</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`,
  }
}
