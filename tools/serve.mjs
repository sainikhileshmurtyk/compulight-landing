/*
 * Local preview of the built site, including the contact form.
 * Nothing is emailed: each message is printed in this window instead.
 *   npm run preview      then open http://localhost:8788
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { handle_contact } from '../functions/api/contact.js';

await import('./build.mjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT || 8788);
const content_types = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.avif': 'image/avif', '.txt': 'text/plain; charset=utf-8' };
const policy = fs.readFileSync(path.join(root, '_headers'), 'utf8').match(/Content-Security-Policy: (.*)/)[1].trim();

// Stand in for the email service.
globalThis.fetch = async (url, options) => {
  console.log('\n--- A message would be emailed ---\n', JSON.parse(options.body), '\n');
  return new Response('{}', { status: 201 });
};

http.createServer(async (req, res) => {
  let name;
  try {
    name = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    console.warn('Bad address requested:', req.url);
    res.writeHead(400);
    return res.end('Bad request');
  }

  if (name === '/api/contact' && req.method === 'POST') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const request = new Request(`http://${req.headers.host}${name}`, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) });
    const response = await handle_contact({ request, env: { BREVO_API_KEY: 'preview' } });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    return res.end(await response.text());
  }

  let file = path.join(root, name.endsWith('/') ? `${name}index.html` : name);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const ext = path.extname(file);
  let body = fs.readFileSync(file);
  const headers = { 'Content-Type': content_types[ext] || 'application/octet-stream', 'Content-Security-Policy': policy };
  if (name.startsWith('/assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  if (['.html', '.svg', '.txt'].includes(ext)) {
    body = zlib.brotliCompressSync(body);
    headers['Content-Encoding'] = 'br';
  }
  res.writeHead(200, headers);
  res.end(body);
}).listen(port, '127.0.0.1', () => console.log(`\nPreview: http://localhost:${port}   (Ctrl+C to stop)`));
