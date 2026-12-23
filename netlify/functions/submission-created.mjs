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
  overview: {
    subject: 'The C.S.L.K. Group overview',
    body: [
      'Thank you for your interest in C.S.L.K. Group.',
      'As requested, our one-page firm overview is below.',
      'If you would like to discuss a matter in confidence, you may reply to this email.',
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

// Private booking link, offered only to visitors who completed the concierge assessment.
const BOOKING_URL = /^https:\/\//.test(process.env.BOOKING_URL || '') ? process.env.BOOKING_URL : '';
// Where new-inquiry briefs are sent.
const BRIEF_TO = process.env.BRIEF_TO || 'leah.abiara@cslkgroup.com';

// Service-specific lines for inquiries sent through the concierge. Only these fixed
// texts go out; nothing the visitor typed is echoed back except their first name.
const SERVICE_LINES = {
  'Growth': 'Our first conversation will start from what you shared: your priorities and where growth should come from next.',
  'Strategic Partnerships': 'Our first conversation will start from what you shared: the partnerships that matter most and what each side needs to bring.',
  'Market Expansion': 'Our first conversation will start from what you shared: the market you are entering and the people who matter there.',
  'Narrative Governance': 'Our first conversation will start from what you shared: how you are regarded today and what needs protecting or advancing.',
  'The Perception Review': 'Our first conversation will start from what you shared, and how a Perception Review would assess how you are seen and where the exposure lies.',
  'A private conversation': 'Our first conversation will start from what you shared, so we can understand your situation and where we can help.',
};
const conciergeService = (msg) => {
  const m = /^Via concierge\. Recommended: ([^.]+(?:\.[^.]+)?)\. /.exec(String(msg || ''));
  if (!m) return null;
  return Object.keys(SERVICE_LINES).find((k) => m[1].startsWith(k)) || null;
};

const html = (greet, lines, button) => `<!DOCTYPE html><html><body style="margin:0;background:#F7F5F0;font-family:Georgia,'Times New Roman',serif;color:#1c2540">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F7F5F0;padding:32px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:4px solid #581119">
<tr><td style="background:#0B1838;padding:22px 32px;text-align:center;font-family:Arial,sans-serif;font-size:12px;letter-spacing:4px;color:#E4CC91">C.S.L.K. GROUP</td></tr>
<tr><td style="padding:32px;font-size:17px;line-height:1.6">
<p style="margin:0 0 16px">${greet}</p>
${lines.map((l) => `<p style="margin:0 0 16px">${esc(l)}</p>`).join('')}
${button ? `<p style="margin:8px 0 20px"><a href="${esc(button.href)}" style="display:inline-block;background:#581119;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;letter-spacing:2px;padding:12px 22px">${esc(button.label)}</a></p>` : ''}
<p style="margin:24px 0 0">With regards,<br>C.S.L.K. Group</p>
</td></tr>
<tr><td style="padding:18px 32px;border-top:1px solid #eee5d3;font-family:Arial,sans-serif;font-size:11px;letter-spacing:1px;color:#7a6b55">MIAMI · <a href="https://cslkgroup.com" style="color:#7a6b55">CSLKGROUP.COM</a></td></tr>
</table></td></tr></table></body></html>`;


// A one-page brief for the founder on every inquiry, so the first call starts prepared.
const fieldOf = (msg, label) => { const m = new RegExp('^' + label + ': (.*)$', 'mi').exec(msg); return m ? m[1].trim() : ''; };
const briefSubject = (form, svc, msg) => {
  const fit = fieldOf(msg, 'Fit').split(/[,;(]/)[0].trim();
  const what = svc || (form === 'private-inquiry' ? 'Private inquiry' : 'Website inquiry');
  return `New inquiry: ${what}${fit ? ` · fit ${fit.toLowerCase()}` : ''}`.slice(0, 120);
};
const briefText = (form, data) => Object.entries(data).filter(([k]) => !/^(bot-field|form-name|ip|user_agent|referrer)$/.test(k)).map(([k, v]) => `${k}: ${v}`).join('\n\n');
const briefHtml = (form, data, svc) => {
  const msg = String(data['how-can-we-help'] || data.message || '');
  const rows = Object.entries(data)
    .filter(([k]) => !/^(bot-field|form-name|ip|user_agent|referrer|how-can-we-help)$/.test(k))
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#7a6b55;font-size:12px;letter-spacing:1px;text-transform:uppercase;vertical-align:top;white-space:nowrap">${esc(k.replace(/-/g, ' '))}</td><td style="padding:6px 0;font-size:15px">${esc(v)}</td></tr>`).join('');
  const lines = msg.split('\n').map((l) => l.trim()).filter(Boolean);
  const prep = fieldOf(msg, 'Prepare');
  const body = lines.filter((l) => !/^Prepare:/i.test(l)).map((l) => {
    const m = /^([A-Za-z ]{2,20}): (.*)$/.exec(l);
    return m ? `<p style="margin:0 0 8px"><b style="color:#581119">${esc(m[1])}:</b> ${esc(m[2])}</p>` : `<p style="margin:0 0 8px">${esc(l)}</p>`;
  }).join('');
  const prepHtml = prep ? `<div style="margin:18px 0 0;padding:14px 16px;background:#F7F5F0;border-left:3px solid #B8964A"><div style="font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px;color:#7a6b55;margin-bottom:8px">QUESTIONS FOR THE FIRST CALL</div>${prep.split(';').map((q) => q.trim()).filter(Boolean).map((q) => `<p style="margin:0 0 6px">• ${esc(q)}</p>`).join('')}</div>` : '';
  return `<!DOCTYPE html><html><body style="margin:0;background:#F7F5F0;font-family:Georgia,serif;color:#1c2540"><table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center"><table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-top:4px solid #581119"><tr><td style="background:#0B1838;padding:16px 28px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:3px;color:#E4CC91">NEW INQUIRY${svc ? ' · ' + esc(svc.toUpperCase()) : ''}</td></tr><tr><td style="padding:24px 28px;font-size:15px;line-height:1.55"><table cellpadding="0" cellspacing="0">${rows}</table><div style="margin-top:16px">${body}</div>${prepHtml}<p style="margin:20px 0 0;font-family:Arial,sans-serif;font-size:12px;color:#7a6b55">Reply to this email to answer the visitor directly. Respond within 48 hours.</p></td></tr></table></td></tr></table></body></html>`;
};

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
    const msg = data['how-can-we-help'] || '';
    const svc = form === 'inquiry' ? conciergeService(msg) : null;
    let subject = copy.subject, body = copy.body, button = null;
    if (svc) {
      subject = svc === 'A private conversation' ? 'Your inquiry has been received' : `Your inquiry about ${svc}`;
      body = [
        'Thank you for speaking with our concierge.',
        svc === 'A private conversation' ? 'We have received your inquiry.' : `We have received your inquiry about ${svc}.`,
        SERVICE_LINES[svc],
        'We will respond within 48 hours, and every inquiry is handled in confidence.',
      ];
      if (BOOKING_URL) { body.push('If you would like to choose a time now, you may book a private call.'); button = { href: BOOKING_URL, label: 'BOOK A PRIVATE CALL' }; }
    }
    if (form === 'overview') button = { href: 'https://cslkgroup.com/CSLK-Group-Overview.pdf', label: 'DOWNLOAD THE OVERVIEW' };
    const text = `${greet.replace(/&[a-z#0-9]+;/g, '')}\n\n${body.join('\n\n')}${button ? `\n\n${button.href}` : ''}\n\nWith regards,\nC.S.L.K. Group\nMiami · cslkgroup.com`;
    const send = (payload) => fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, ...payload }),
    });
    const r = await send({ to: [to], reply_to: REPLY_TO, subject, html: html(greet, body, button), text });
    console.log(JSON.stringify({ autoReply: form, personalized: !!svc, ok: r.ok, status: r.status }));
    if (form === 'inquiry' || form === 'private-inquiry') {
      const b = await send({ to: [BRIEF_TO], reply_to: to, subject: briefSubject(form, svc, msg), html: briefHtml(form, data, svc), text: briefText(form, data) });
      console.log(JSON.stringify({ brief: form, ok: b.ok, status: b.status }));
    }
  } catch (e) {
    console.log('auto-reply error', String(e).slice(0, 200));
  }
  return { statusCode: 200 };
};
