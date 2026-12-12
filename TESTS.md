# Tests

## How to run them

**In short:** `npm test` needs only Node. `npm run test:browser` also needs Chrome and a copy of Playwright.

**Details**

```sh
npm test
PLAYWRIGHT_PATH=/path/to/node_modules/playwright npm run test:browser
```

Playwright is deliberately not listed in `package.json`, so the site keeps zero dependencies. No test sends email.

## What is covered

**In short:** the form's server code, the built files, and what a visitor can see and do.

**Details**

| File | Checks |
| --- | --- |
| `tools/test-contact.mjs` (13) | Sending, destination setting, rejected input, spam trap, other origins, missing key, service failures |
| `tools/test-site.mjs` (5) | No blank legal fields, security policy matches inline code, no broken file links, preview server including a malformed address, brand colours only |
| `tools/test-browser.mjs` (13) | Pager and keyboard, contact window and focus, incomplete, sent and failed messages, drawings moving and standing still with reduced motion, no sideways overflow, no JavaScript, legal pages, contrast of controls, cards at awkward window sizes, fonts |

Not covered: Safari, Firefox, real phones, screen readers, and delivery of a real email.

## Latest results

**In short:** all 31 checks passed on 12 December 2026.

**Details**

* Node 26.8.1, Chrome 158, Windows 11.
* `npm test`: 18 passed, 0 failed. `npm run test:browser`: 13 passed, 0 failed.
* Manual run in `wrangler dev` 4.173.1: home and privacy pages 200, unknown address 404, `GET /api/contact` 405, broken
  data 400, plain-text post 415, valid message without a key 503.
* Results for every individual change are in [docs/test-logs/](docs/test-logs/).
