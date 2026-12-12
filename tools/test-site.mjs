/*
 * Checks the built site and the local preview server. No dependencies:  npm test
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const page_names = ['index.html', 'legal/impressum.html', 'legal/datenschutz.html'];
const port = 8797;

// Ask for a raw path, without the tidying that fetch() would apply to it.
const request_status = raw_path => new Promise((resolve, reject) => {
  http.get({ host: '127.0.0.1', port, path: raw_path }, response => {
    response.resume();
    resolve(response.statusCode);
  }).on('error', reject);
});

let server;
test.before(async () => {
  server = spawn(process.execPath, [path.join(root, 'tools', 'serve.mjs')], { env: { ...process.env, PORT: String(port) } });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => String(chunk).includes('Preview:') && resolve());
    server.on('exit', code => reject(new Error(`preview server stopped with code ${code}`)));
  });
});
test.after(() => server.kill());

test('every page is built, and nothing on it is left to fill in', () => {
  for (const page of page_names) {
    const html = fs.readFileSync(path.join(dist, page), 'utf8');
    assert.doesNotMatch(html, /\[\[/, page);
  }
});

test('the security policy lists exactly the inline code the pages contain', () => {
  const headers = fs.readFileSync(path.join(dist, '_headers'), 'utf8');
  const found = new Set();
  for (const page of page_names) {
    const html = fs.readFileSync(path.join(dist, page), 'utf8');
    for (const [, , code] of html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g)) {
      found.add(`'sha256-${crypto.createHash('sha256').update(code).digest('base64')}'`);
    }
  }
  assert.deepEqual([...headers.matchAll(/'sha256-[^']+'/g)].map(match => match[0]).sort(), [...found].sort());
});

test('every local file a page points to exists', () => {
  for (const page of page_names) {
    const html = fs.readFileSync(path.join(dist, page), 'utf8');
    const references = [
      ...[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1]),
      ...[...html.matchAll(/srcset="([^"]+)"/g)].flatMap(match => match[1].split(',').map(item => item.trim().split(' ')[0])),
      ...[...html.matchAll(/url\("?([^")]+)"?\)/g)].map(match => match[1]),
    ];
    for (const reference of references) {
      const target = reference.split('#')[0];
      if (!target || /^(https?:|mailto:|data:)/.test(target)) continue;
      assert.ok(fs.existsSync(path.resolve(dist, path.dirname(page), target)), `${page} -> ${reference}`);
    }
  }
});

test('the preview server answers pages, missing files and the form', async () => {
  assert.equal(await request_status('/'), 200);
  assert.equal(await request_status('/legal/impressum.html'), 200);
  assert.equal(await request_status('/nothing-here'), 404);
  assert.equal(await request_status('/../package.json'), 404);
  assert.equal(await request_status('/%'), 400);
  assert.equal(await request_status('/'), 200);
  const response = await fetch(`http://127.0.0.1:${port}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Ada', email: 'ada@example.org', message: 'Hello' }),
  });
  assert.deepEqual(await response.json(), { ok: true });
});

// The documented brand colours. A two-digit opacity may be added to any of them.
const palette = ['0b141c', '152630', '1d313b', 'f3f8f8', 'acbec6', '38505b', '4ce9d5', 'ffb46b', '214549', '79c9c3', '49372d', 'e5ae81', '263943', 'a7b9c1'];

test('styles and drawings use only brand colours', () => {
  for (const file of ['styles.css', 'legal/legal.css', 'main.js']) {
    const source = fs.readFileSync(path.join(root, 'public', file), 'utf8');
    const others = [...source.matchAll(/#([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?\b/g)].map(match => match[1].toLowerCase()).filter(colour => !palette.includes(colour));
    // Three-digit black only appears inside fade masks, where it means "fully visible".
    assert.deepEqual(others, [], file);
  }
});
