type Lang = 'en' | 'zh' | 'ms'

const content = {
  en: {
    subject: 'Reset your jio.zone password',
    title: 'Reset Password',
    body: 'We received a request to reset your merchant dashboard password. If this was you, click the button below.',
    cta: 'Reset Password',
    expiry: 'This link will expire in 1 hour.',
    footer: 'If you did not request this, please ignore this email.'
  },
  zh: {
    subject: '重置您的 jio.zone 密码',
    title: '重置密码',
    body: '我们收到了重置您商家后台密码的请求。如果是您本人操作，请点击下方按钮。',
    cta: '重置密码',
    expiry: '此链接将在 1 小时内过期。',
    footer: '如果您没有请求此操作，请忽略此邮件。'
  },
  ms: {
    subject: 'Tetapkan semula kata laluan jio.zone anda',
    title: 'Set Semula Kata Laluan',
    body: 'Kami menerima permintaan untuk menetapkan semula kata laluan dashboard merchant anda. Jika ini adalah anda, klik butang di bawah.',
    cta: 'Set Semula',
    expiry: 'Pautan ini akan tamat tempoh dalam masa 1 jam.',
    footer: 'Jika anda tidak meminta ini, sila abaikan e-mel ini.'
  }
}

export function passwordResetEmail(resetUrl: string, lang: Lang = 'en') {
  const c = content[lang] || content.en
  
  return {
    subject: c.subject,
    html: `
<div style="background:#f9fafb;padding:40px 0;font-family:sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">
    <tr><td style="background:#1D9E75;padding:32px;text-align:center;">
      <div style="font-size:24px;font-weight:700;color:#fff;">jio.zone</div>
    </td></tr>
    <tr><td style="padding:40px;">
      <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;color:#111827;">${c.title}</h1>
      <p style="margin:0 0 24px;font-size:15px;color:#4b5563;line-height:1.6;">${c.body}</p>
      
      <div style="text-align:center;margin:32px 0;">
        <a href="${resetUrl}" style="background:#1D9E75;color:#fff;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block;">
          ${c.cta}
        </a>
      </div>
      
      <p style="margin:0;font-size:13px;color:#9ca3af;text-align:center;">${c.expiry}</p>
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:32px 0;" />
      <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">${c.footer}</p>
    </td></tr>
  </table>
</div>`
  }
}