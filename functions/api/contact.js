/*
 * Receives the contact form and emails it to us. Runs in the Cloudflare Worker (see worker.js) at /api/contact.
 * Nothing is stored here. The destination address and API key never reach the visitor's browser.
 *
 * Settings (Cloudflare > the Worker > Settings > Variables and Secrets):
 *   BREVO_API_KEY  required, secret. API key from the email service (brevo.com).
 *   CONTACT_TO     optional. Where enquiries arrive.
 *   CONTACT_FROM   optional. Sender address; must be verified in Brevo.
 */
const default_address = 'website@compulight.co';
const field_limits = { name: 100, email: 200, organisation: 120, message: 4000 };
const email_pattern = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/;

const answer = (status, ok) => new Response(JSON.stringify({ ok }), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const one_line = text => text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();

export async function handle_contact({ request, env }) {
  // Only accept submissions sent from this site.
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return answer(403, false);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return answer(415, false);

  const body = await request.text();
  if (body.length > 20000) return answer(413, false);
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return answer(400, false);
  }
  if (!data || typeof data !== 'object') return answer(400, false);

  // A filled trap field means a bot. Pretend it worked so it does not retry.
  if (data.website) return answer(200, true);

  const form = {};
  for (const [field, limit] of Object.entries(field_limits)) {
    form[field] = typeof data[field] === 'string' ? data[field].trim() : '';
    if (form[field].length > limit) return answer(400, false);
  }
  const name = one_line(form.name);
  if (!name || !form.message || !email_pattern.test(form.email)) return answer(400, false);

  if (!env.BREVO_API_KEY) {
    console.error('BREVO_API_KEY is not set');
    return answer(503, false);
  }

  // Plain text only, so nothing a visitor types is ever interpreted as markup.
  const text = [
    `Name: ${name}`,
    `Email: ${form.email}`,
    `Organisation: ${one_line(form.organisation) || '-'}`,
    '',
    form.message,
  ].join('\n');

  try {
    const sent = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'Compulight website', email: env.CONTACT_FROM || default_address },
        to: [{ email: env.CONTACT_TO || default_address }],
        replyTo: { name, email: form.email },
        subject: `Website enquiry from ${name}`,
        textContent: text,
      }),
    });
    if (sent.ok) return answer(200, true);
    console.error('Email service answered', sent.status);
  } catch (error) {
    console.error('Email service unreachable', error.message);
  }
  return answer(502, false);
}
