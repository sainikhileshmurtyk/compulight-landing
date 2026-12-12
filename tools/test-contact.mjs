/* Checks the contact function without sending any email:  npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { handle_contact } from '../functions/api/contact.js';

const good = { name: 'Ada', email: 'ada@example.org', organisation: '', message: 'Hello there' };

async function submit(body, { headers = {}, env = { BREVO_API_KEY: 'k' }, service = 201 } = {}) {
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({ url, options, mail: JSON.parse(options.body) });
    if (service === 'down') throw new Error('network');
    return new Response('{}', { status: service });
  };
  const request = new Request('https://site.example/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://site.example', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const response = await handle_contact({ request, env });
  return { status: response.status, sent };
}

test('a complete message is emailed to the site address, replying to the visitor', async () => {
  const { status, sent } = await submit(good);
  assert.equal(status, 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].mail.to[0].email, 'website@compulight.co');
  assert.deepEqual(sent[0].mail.replyTo, { name: 'Ada', email: 'ada@example.org' });
  assert.match(sent[0].mail.textContent, /Hello there/);
});

test('the destination can be changed with a setting', async () => {
  const { sent } = await submit(good, { env: { BREVO_API_KEY: 'k', CONTACT_TO: 'other@example.org' } });
  assert.equal(sent[0].mail.to[0].email, 'other@example.org');
});

test('line breaks cannot be smuggled into the subject', async () => {
  const { sent } = await submit({ ...good, name: 'Ada\r\nBcc: x@example.org' });
  assert.doesNotMatch(sent[0].mail.subject, /[\r\n]/);
});

for (const [label, body] of [
  ['no name', { ...good, name: '  ' }],
  ['no message', { ...good, message: '' }],
  ['a bad email address', { ...good, email: 'not-an-address' }],
  ['two addresses', { ...good, email: 'a@example.org,b@example.org' }],
  ['an over-long message', { ...good, message: 'x'.repeat(4001) }],
  ['broken data', '{'],
  ['empty data', 'null'],
]) {
  test(`rejects ${label}`, async () => {
    const { status, sent } = await submit(body);
    assert.equal(status, 400);
    assert.equal(sent.length, 0);
  });
}

test('bots that fill the hidden field are ignored', async () => {
  const { status, sent } = await submit({ ...good, website: 'spam' });
  assert.equal(status, 200);
  assert.equal(sent.length, 0);
});

test('refuses submissions from other websites and non-JSON posts', async () => {
  assert.equal((await submit(good, { headers: { Origin: 'https://elsewhere.example' } })).status, 403);
  assert.equal((await submit(good, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
});

test('reports failure when the key is missing or the email service fails', async () => {
  assert.equal((await submit(good, { env: {} })).status, 503);
  assert.equal((await submit(good, { service: 401 })).status, 502);
  assert.equal((await submit(good, { service: 'down' })).status, 502);
});
