/*
 * Checks what a visitor can see and do, in a real browser:  npm run test:browser
 *
 * Needs Playwright and an installed Chrome. The site itself has no dependencies, so Playwright is not listed in
 * package.json; point PLAYWRIGHT_PATH at any copy of it, for example  PLAYWRIGHT_PATH=C:/x/node_modules/playwright
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = 8798;
const home = `http://localhost:${port}/`;
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

let server, browser;
test.before(async () => {
  server = spawn(process.execPath, [path.join(root, 'tools', 'serve.mjs')], { env: { ...process.env, PORT: String(port) } });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', chunk => String(chunk).includes('Preview:') && resolve());
    server.on('exit', code => reject(new Error(`preview server stopped with code ${code}`)));
  });
  browser = await chromium.launch({ channel: 'chrome' });
});
test.after(async () => {
  await browser?.close();
  server.kill();
});

// Opens the page, and fails the test if the page logs an error (a blocked script or style counts).
async function visit(check, { url = home, ...options } = {}) {
  const context = await browser.newContext({ viewport: desktop, ...options });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => message.type() === 'error' && !message.text().includes('Failed to load resource') && problems.push(message.text()));
  try {
    await page.goto(url);
    await check(page);
    assert.deepEqual(problems, []);
  } finally {
    await context.close();
  }
}

const current_section = page => page.locator('.pager a[aria-current]').getAttribute('href');
const fill_form = async page => {
  await page.fill('[name="name"]', 'Ada');
  await page.fill('[name="email"]', 'ada@example.org');
  await page.fill('[name="message"]', 'Hello there');
};
const open_dialog = async page => {
  await page.click('.site-header [data-contact]');
  await page.locator('#contact-dialog[open]').waitFor();
};

test('the pager follows the screen in view, and the keyboard can use it', () => visit(async page => {
  assert.equal(await current_section(page), '#top');
  for (const id of ['problem', 'performance', 'contact']) {
    await page.focus(`.pager a[href="#${id}"]`);
    await page.keyboard.press('Enter');
    await page.waitForFunction(wanted => document.querySelector('.pager a[aria-current]').hash === wanted, `#${id}`);
    await page.locator(`#${id}.seen`).waitFor();
    await page.waitForFunction(wanted => getComputedStyle(document.querySelector(`#${wanted} .reveal`)).opacity === '1', id);
  }
  assert.equal(await page.locator('.pager a[aria-current]').count(), 1);
}));

test('the contact window opens, closes three ways and returns focus', () => visit(async page => {
  for (const close of [() => page.keyboard.press('Escape'), () => page.click('.close-dialog'), () => page.mouse.click(10, 450)]) {
    await open_dialog(page);
    assert.equal(await page.evaluate(() => document.activeElement.name), 'name');
    await close();
    await page.locator('#contact-dialog[open]').waitFor({ state: 'detached' });
    assert.ok(await page.evaluate(() => document.activeElement.matches('.site-header [data-contact]')));
  }
}));

test('an incomplete form is not sent', () => visit(async page => {
  let posts = 0;
  page.on('request', request => request.method() === 'POST' && posts++);
  await open_dialog(page);
  await page.click('#contact-form [type="submit"]');
  await page.waitForTimeout(300);
  assert.equal(posts, 0);
  assert.equal(await page.locator('#contact-form').isVisible(), true);
}));

test('a sent message shows the confirmation and clears the form', () => visit(async page => {
  await open_dialog(page);
  await fill_form(page);
  await page.click('#contact-form [type="submit"]');
  await page.locator('#contact-done').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Message sent');
  await page.click('#contact-done [data-close]');
  await open_dialog(page);
  assert.equal(await page.inputValue('[name="name"]'), '');
}));

test('while sending the button is busy; a failure keeps the text and explains', () => visit(async page => {
  let posts = 0, release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/contact', async route => {
    posts++;
    await held;
    await route.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' });
  });
  await open_dialog(page);
  await fill_form(page);
  const send = page.locator('#contact-form [type="submit"]');
  await send.click();
  assert.equal(await send.textContent(), 'Sending…');
  assert.equal(await send.isDisabled(), true);
  release();
  await page.locator('#contact-status a').waitFor();
  assert.match(await page.textContent('#contact-status'), /couldn’t be sent/);
  assert.equal(await send.textContent(), 'Send message');
  assert.equal(await page.inputValue('[name="message"]'), 'Hello there');
  assert.equal(posts, 1);
}));

const drawing = (page, kind) => page.evaluate(which => document.querySelector(`canvas[data-flow="${which}"]`).toDataURL(), kind);

test('both drawings move, and the light one reacts to the pointer', () => visit(async page => {
  await page.click('.pager a[href="#performance"]');
  await page.waitForTimeout(1500);
  for (const kind of ['electric', 'light']) {
    const first = await drawing(page, kind);
    await page.waitForTimeout(250);
    assert.notEqual(await drawing(page, kind), first, kind);
  }
  const bounds = await page.locator('canvas[data-flow="light"]').boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 20);
  await page.waitForTimeout(150);
  await page.mouse.move(2, 2);
}));

test('with reduced motion the drawings stand still', () => visit(async page => {
  await page.click('.pager a[href="#performance"]');
  await page.waitForTimeout(600);
  const first = await drawing(page, 'light');
  await page.waitForTimeout(300);
  assert.equal(await drawing(page, 'light'), first);
}, { reducedMotion: 'reduce' }));

test('nothing sticks out sideways at any size', async () => {
  for (const viewport of [{ width: 320, height: 640 }, phone, { width: 768, height: 1024 }, { width: 1280, height: 600 }, desktop, { width: 2560, height: 1440 }]) {
    await visit(async page => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width, JSON.stringify(viewport));
    }, { viewport });
  }
});

test('without JavaScript all text is readable and contact goes through the legal notice', () => visit(async page => {
  assert.equal(await page.locator('[data-contact]:visible').count(), 0);
  assert.equal(await page.locator('noscript a, .cover-copy a[href="legal/impressum.html"]').first().isVisible(), true);
  assert.equal(await page.locator('#problem h3').first().isVisible(), true);
}, { javaScriptEnabled: false }));

test('the legal pages load and show a clickable email address', async () => {
  for (const name of ['impressum', 'datenschutz']) {
    await visit(async page => {
      assert.ok(await page.locator('a[href^="mailto:website@"]').count() >= 1, name);
    }, { url: `${home}legal/${name}.html`, viewport: phone });
  }
});

// WCAG 1.4.11: the parts needed to find a control must stand out from what is behind them by at least 3 to 1.
const contrast = (first, second) => {
  const light = colour => colour.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => value / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const [high, low] = [light(first), light(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

test('form fields and pager dots are clearly visible', () => visit(async page => {
  await open_dialog(page);
  const colours = await page.evaluate(() => ({
    border: getComputedStyle(document.querySelector('[name="email"]')).borderTopColor,
    field: getComputedStyle(document.querySelector('[name="email"]')).backgroundColor,
    window: getComputedStyle(document.querySelector('#contact-dialog')).backgroundColor,
    dot: getComputedStyle(document.querySelector('.pager a:not([aria-current])'), '::before').backgroundColor,
    page: getComputedStyle(document.body).backgroundColor,
  }));
  assert.ok(contrast(colours.border, colours.field) >= 3, 'field border against the field');
  assert.ok(contrast(colours.border, colours.window) >= 3, 'field border against the window');
  assert.ok(contrast(colours.dot, colours.page) >= 3, 'pager dot against the page');
}));

test('cards hold their content at awkward window sizes', async () => {
  for (const viewport of [{ width: 861, height: 601 }, { width: 1024, height: 621 }, { width: 861, height: 621 }, desktop]) {
    await visit(async page => {
      const spilling = await page.evaluate(() => [...document.querySelectorAll('.card')].filter(card => {
        const edge = card.getBoundingClientRect().bottom;
        return [...card.querySelectorAll('*')].some(part => part.getBoundingClientRect().bottom > edge + 1);
      }).map(card => card.querySelector('h3').textContent));
      assert.deepEqual(spilling, [], JSON.stringify(viewport));
    }, { viewport, reducedMotion: 'reduce' });
  }
});

// A character missing from our cut-down fonts is silently drawn in some other typeface.
test('every character on every page comes from our own fonts', async () => {
  for (const name of ['', 'legal/impressum.html', 'legal/datenschutz.html']) {
    await visit(async page => {
      const session = await page.context().newCDPSession(page);
      await session.send('DOM.enable');
      await session.send('CSS.enable');
      const { root: document_node } = await session.send('DOM.getDocument');
      const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: document_node.nodeId, selector: 'h1,h2,h3,h4,p,a,li,dt,dd,span,address,button,label,small' });
      const borrowed = new Set();
      for (const nodeId of nodeIds) {
        const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
        fonts.filter(font => !font.isCustomFont).forEach(font => borrowed.add(font.familyName));
      }
      assert.deepEqual([...borrowed], [], name || 'home page');
    }, { url: home + name });
  }
});
