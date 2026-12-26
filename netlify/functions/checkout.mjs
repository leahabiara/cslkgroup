// Creates an in-line (embedded) Stripe Checkout session for the paid Private Consultation.
// Keys live only in Netlify environment variables, entered by the account owner:
//   STRIPE_SECRET_KEY        (sk_live_... or sk_test_...)
//   STRIPE_PUBLISHABLE_KEY   (pk_live_... or pk_test_...)
//   STRIPE_CONSULT_PRICE     (price_... for the $2,500 Private Consultation)
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const sk = process.env.STRIPE_SECRET_KEY, pk = process.env.STRIPE_PUBLISHABLE_KEY, price = process.env.STRIPE_CONSULT_PRICE;
  if (!sk || !pk || !price) return json({ error: 'not_configured' }, 503);
  let b = {};
  try { b = await req.json(); } catch (_) { return json({ error: 'bad_request' }, 400); }
  const email = clean(b.email, 160), name = clean(b.name, 120), service = clean(b.service, 80), tier = clean(b.tier, 20);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'email' }, 400);

  const base = {
    mode: 'payment',
    'line_items[0][price]': price,
    'line_items[0][quantity]': '1',
    customer_email: email,
    customer_creation: 'always',
    'phone_number_collection[enabled]': 'true',
    submit_type: 'book',
    redirect_on_completion: 'never',
    'consent_collection[terms_of_service]': 'required',
    'custom_text[terms_of_service_acceptance][message]': 'I agree to the [Terms of Use](https://cslkgroup.com/terms), including that consultation fees are non-refundable.',
    'custom_text[submit][message]': 'Non-refundable. One reschedule with 48 hours’ notice. Credited toward any engagement begun within 30 days.',
    'metadata[offer]': 'private_consultation',
    'metadata[source]': 'concierge',
    'metadata[name]': name,
    'metadata[service]': service,
    'metadata[tier]': tier,
    'payment_intent_data[description]': 'C.S.L.K. Group · Private Consultation',
    'payment_intent_data[metadata][service]': service,
  };
  const create = (ui) => fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + sk, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...base, ui_mode: ui }).toString(),
  });
  try {
    // Newer API versions name the embedded form "embedded_page"; older ones "embedded".
    let r = await create('embedded_page');
    if (!r.ok) r = await create('embedded');
    const s = await r.json();
    if (!r.ok || !s.client_secret) { console.error('stripe', s && s.error && s.error.message); return json({ error: 'stripe' }, 502); }
    return json({ clientSecret: s.client_secret, publishableKey: pk });
  } catch (e) {
    console.error('checkout', e && e.message);
    return json({ error: 'network' }, 502);
  }
};

export const config = { path: '/api/checkout' };
