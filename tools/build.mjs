/*
 * Turns public/ (easy to edit) into dist/ (as fast as possible). No dependencies.
 *   - styles and scripts are written into each page, so nothing blocks the first paint
 *   - asset files get a content hash in their name, so browsers may cache them for a year
 *   - the security policy is rewritten to allow exactly this inline code and nothing else
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out_dir = path.join(root, 'dist');
const page_names = ['index.html', 'legal/impressum.html', 'legal/datenschutz.html'];

fs.rmSync(out_dir, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out_dir, { recursive: true });

const read = file => fs.readFileSync(path.join(out_dir, file), 'utf8').replace(/\r\n/g, '\n');
const write = (file, text) => fs.writeFileSync(path.join(out_dir, file), text);
const sha = data => crypto.createHash('sha256').update(data);

// Fingerprint assets.
const hashed_names = new Map();
for (const entry of fs.readdirSync(path.join(out_dir, 'assets'), { recursive: true })) {
  const file = path.join(out_dir, 'assets', entry);
  if (!fs.statSync(file).isFile() || file.endsWith('.txt')) continue;
  const { dir, name, ext } = path.parse(file);
  const stamped = path.join(dir, `${name}.${sha(fs.readFileSync(file)).digest('hex').slice(0, 8)}${ext}`);
  fs.renameSync(file, stamped);
  const web = f => path.relative(out_dir, f).split(path.sep).join('/');
  hashed_names.set(web(file), web(stamped));
}
const use_hashed_names = text => [...hashed_names].reduce((result, [from, to]) => result.replaceAll(from, to), text);

const minify_css = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1').replace(/;}/g, '}').trim();
// Deliberately cautious: only drops whole-line comments, indentation and blank lines.
const minify_js = js => js.replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, '').split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('//')).join('\n');

const hashes = { script: new Set(), style: new Set() };
const allow = (kind, code) => hashes[kind].add(`'sha256-${sha(code).digest('base64')}'`);
const inlined = new Set();
const placeholders = new Set();

for (const page of page_names) {
  const folder = path.posix.dirname(page);
  const load = href => {
    const file = path.posix.join(folder, href);
    inlined.add(file);
    return read(file);
  };
  let html = read(page).replace(/<!--[\s\S]*?-->/g, '');

  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => {
    const css = use_hashed_names(minify_css(load(href)));
    allow('style', css);
    return `<style>${css}</style>`;
  });

  const scripts = [];
  html = html.replace(/\s*<script src="([^"]+)" defer><\/script>/g, (_, href) => {
    scripts.push(minify_js(load(href)));
    return '';
  });
  if (scripts.length) {
    const code = scripts.join('\n;\n');
    if (code.includes('</script')) throw new Error(`${page}: script contains a closing tag`);
    allow('script', code);
    html = html.replace('</body>', () => `<script>${code}</script>\n</body>`);
  }

  html = use_hashed_names(html).replace(/\n\s*/g, '\n');
  for (const [mark] of html.matchAll(/\[\[[^\]]+\]\]/g)) placeholders.add(mark);
  write(page, html);
}
for (const file of inlined) fs.rmSync(path.join(out_dir, file));

const headers = read('_headers')
  .replace("script-src 'self'", `script-src ${[...hashes.script].join(' ')}`)
  .replace("style-src 'self'", `style-src ${[...hashes.style].join(' ')}`)
  .replace('max-age=604800', 'max-age=31536000, immutable');
write('_headers', headers);

const kb = file => `${(fs.statSync(path.join(out_dir, file)).size / 1024).toFixed(1)} KB`;
console.log(`Built dist/  (home page ${kb('index.html')} before compression)`);

if (placeholders.size) {
  console.warn(`\nNot ready to publish. Fill in these blanks in public/legal/:\n  ${[...placeholders].join('\n  ')}`);
  // On Cloudflare, refuse to put an incomplete legal notice on the live site. Previews still build.
  if (process.env.WORKERS_CI_BRANCH === 'main') process.exit(1);
}
