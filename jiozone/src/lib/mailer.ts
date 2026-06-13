import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   Number(process.env.SMTP_PORT ?? 465),
  secure: true, // SSL
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

export interface MailOptions {
  to:      string
  subject: string
  html:    string
}

export async function sendMail(options: MailOptions) {
  const result = await transporter.sendMail({
    from:    process.env.SMTP_FROM ?? 'jio.zone <noreply@jio.zone>',
    to:      options.to,
    subject: options.subject,
    html:    options.html,
  })
  console.log('[mailer] sent:', result.messageId, '→', options.to)
  return result
}
