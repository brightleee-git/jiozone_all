// src/lib/emails/topupRejected.ts
// Sent to merchant when admin rejects their credit top-up request

type Lang = 'en' | 'zh' | 'ms'

const content = {
  en: {
    subject:     (invoiceNo: string) => `Credit request update — ${invoiceNo}`,
    title:       'Credit Request Not Approved',
    body:        (name: string) =>
      `We were unable to process the Promotion Credits top-up request for <strong>${name}</strong>.`,
    reasonLabel: 'REASON',
    resubmit:    'Please resubmit with a clear bank transfer receipt, or contact us if you need help.',
    cta:         'Submit New Request →',
    footer:      'Questions? WhatsApp us or reply to this email.',
  },
  zh: {
    subject:     (invoiceNo: string) => `充值申请更新 — ${invoiceNo}`,
    title:       '充值申请未获批准',
    body:        (name: string) =>
      `很遗憾，<strong>${name}</strong> 的推广积分充值申请未能处理。`,
    reasonLabel: '原因',
    resubmit:    '请重新提交清晰的银行转账收据，或联系我们寻求帮助。',
    cta:         '重新提交申请 →',
    footer:      '有疑问？请 WhatsApp 我们或回复此邮件。',
  },
  ms: {
    subject:     (invoiceNo: string) => `Kemas kini permohonan kredit — ${invoiceNo}`,
    title:       'Permohonan Kredit Tidak Diluluskan',
    body:        (name: string) =>
      `Kami tidak dapat memproses permohonan top-up Kredit Promosi untuk <strong>${name}</strong>.`,
    reasonLabel: 'SEBAB',
    resubmit:    'Sila hantar semula dengan resit pindahan bank yang jelas, atau hubungi kami jika anda memerlukan bantuan.',
    cta:         'Hantar Permohonan Baru →',
    footer:      'Ada soalan? WhatsApp kami atau balas e-mel ini.',
  },
}

export function topupRejectedEmail(
  storeName:  string,
  invoiceNo:  string,
  reason:     string | null,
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
  <tr><td style="background:#111827;padding:32px 40px;text-align:center;">
    <div style="font-size:28px;font-weight:700;color:#fff;letter-spacing:-0.5px;">jio.zone</div>
  </td></tr>
  <tr><td style="padding:40px;">
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:600;color:#111827;">${c.title}</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#6b7280;line-height:1.6;">${c.body(storeName)}</p>

    ${reason ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;margin-bottom:24px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#991b1b;text-transform:uppercase;letter-spacing:0.5px;">${c.reasonLabel}</p>
        <p style="margin:0;font-size:14px;color:#7f1d1d;line-height:1.6;">${reason}</p>
      </td></tr>
    </table>` : ''}

    <p style="margin:0 0 28px;font-size:14px;color:#6b7280;line-height:1.6;">${c.resubmit}</p>

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://jio.zone/merchant/dashboard/credit"
           style="display:inline-block;background:#111827;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 32px;border-radius:8px;">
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
