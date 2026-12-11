// C.S.L.K. Group: automatic reply to website form submissions.
// Netlify runs this after every verified (non-spam) form submission.
// Sends through Resend. Requires the environment variable RESEND_API_KEY
// (set in Netlify, never in code) and cslkgroup.com verified in Resend.
// Without the key it does nothing, so forms keep working as before.

const FROM = 'C.S.L.K. Group <inquiries@cslkgroup.com>';
const REPLY_TO = 'inquiries@cslkgroup.com';

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = (n) => esc(String(n || '').trim().split(/\s+/)[0].slice(0, 40));

const COPY = {
  inquiry: {
    subject: 'We have received your inquiry',
    body: [
      'Thank you for contacting C.S.L.K. Group.',
      'We have received your inquiry and will respond within 48 hours. Every inquiry is handled in confidence.',
      'If your matter is time-sensitive, you may reply to this email.',
    ],
  },
  'private-inquiry': {
    subject: 'Your private inquiry has been received',
    body: [
      'Thank you for your private inquiry.',
      'It has been received in confidence, and a senior member of our team will respond personally within 48 hours.',
      'Please do not send confidential documents by email. Specifics are best discussed in a private conversation.',
    ],
  },
  newsletter: {
    subject: 'Welcome to C.S.L.K. Perspectives',
    body: [
      'Thank you for subscribing to C.S.L.K. Perspectives.',
      'You will receive one essay a month, nothing more.',
      'To unsubscribe at any time, reply to this email with "unsubscribe".',
    ],
  },
};

const html = (greet, lines) => `<!DOCTYPE html><html><body style="margin:0;background:#F7F5F0;font-family:Georgia,'Times New Roman',serif;color:#1c2540">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F5F0;padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid #581119">
<tr><td style="background:#0B1838;padding:22px 32px;text-align:center;font-family:Arial,sans-serif;font-size:12px;letter-spacing:4px;color:#E4CC91">C.S.L.K. GROUP</td></tr>
<tr><td style="padding:32px;font-size:17px;line-height:1.6">
<p style="margin:0 0 16px">${greet}</p>
${lines.map((l) => `<p style="margin:0 0 16px">${esc(l)}</p>`).join('')}
<p style="margin:24px 0 0">With regards,<br>C.S.L.K. Group</p>
</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #eee5d3;font-family:Arial,sans-serif;font-size:11px;letter-spacing:1px;color:#7a6b55">MIAMI · <a href="https://cslkgroup.com" style="color:#7a6b55">CSLKGROUP.COM</a></td></tr>
</table></td></tr></table></body></html>`;

export const handler = async (event) => {
  try {
    const key = process.env.RESEND_API_KEY;
    if (!key) { console.log('auto-reply skipped: RESEND_API_KEY not set'); return { statusCode: 200 }; }
    const payload = JSON.parse(event.body || '{}').payload || {};
    const form = payload.form_name;
    const copy = COPY[form];
    const data = payload.data || {};
    const to = String(data.email || data['email-address'] || '').trim();
    if (!copy || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) || to.length > 160) return { statusCode: 200 };
    const name = firstName(data.name || data['name-or-representative']);
    const greet = name ? `Dear ${name},` : 'Hello,';
    const text = `${greet.replace(/&[a-z#0-9]+;/g, '')}\n\n${copy.body.join('\n\n')}\n\nWith regards,\nC.S.L.K. Group\nMiami · cslkgroup.com`;
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY_TO, subject: copy.subject, html: html(greet, copy.body), text }),
    });
    console.log(JSON.stringify({ autoReply: form, ok: r.ok, status: r.status }));
  } catch (e) {
    console.log('auto-reply error', String(e).slice(0, 200));
  }
  return { statusCode: 200 };
};
