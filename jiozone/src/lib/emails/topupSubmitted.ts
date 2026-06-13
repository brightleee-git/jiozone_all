// src/lib/emails/topupSubmitted.ts
// Sent to admin when a merchant submits a new credit top-up request

export function topupSubmittedEmail(
  storeName:  string,
  invoiceNo:  string,
  amount:     number,
  adminName:  string,
) {
  return {
    subject: `💳 New credit request — ${storeName} (${invoiceNo})`,
    html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;padding:40px 20px;">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="background:#1e293b;border-radius:12px;overflow:hidden;border:1px solid #334155;">
  <tr><td style="background:#0f172a;padding:28px 40px;border-bottom:1px solid #334155;">
    <div style="font-size:22px;font-weight:700;color:#fff;letter-spacing:-0.5px;">jio<span style="color:#1D9E75;">.</span>zone</div>
    <div style="font-size:11px;color:#64748b;margin-top:2px;text-transform:uppercase;letter-spacing:1px;">Admin Notification</div>
  </td></tr>
  <tr><td style="padding:36px 40px;">
    <h1 style="margin:0 0 6px;font-size:20px;font-weight:600;color:#f1f5f9;">New Credit Request</h1>
    <p style="margin:0 0 28px;font-size:14px;color:#94a3b8;line-height:1.6;">
      Hi ${adminName}, a merchant has submitted a new Promotion Credits top-up request.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f172a;border:1px solid #334155;border-radius:8px;margin-bottom:28px;">
      <tr><td style="padding:20px 24px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;width:40%;">Merchant</td>
            <td style="padding:6px 0;font-size:14px;color:#f1f5f9;font-weight:500;">${storeName}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Invoice</td>
            <td style="padding:6px 0;font-size:14px;color:#f1f5f9;font-family:monospace;">${invoiceNo}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Amount</td>
            <td style="padding:6px 0;font-size:18px;color:#1D9E75;font-weight:700;">RM ${amount.toFixed(2)}</td>
          </tr>
        </table>
      </td></tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center">
        <a href="https://jio.zone/admin/dashboard/topups"
           style="display:inline-block;background:#1D9E75;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 28px;border-radius:8px;">
          Review Request →
        </a>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:20px 40px;border-top:1px solid #1e293b;text-align:center;">
    <p style="margin:0;font-size:11px;color:#475569;">© 2026 jio.zone · Admin notification — do not reply</p>
  </td></tr>
</table>
</td></tr>
</table>
</body></html>`,
  }
}
