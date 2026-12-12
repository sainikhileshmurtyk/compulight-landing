# How the site is built

## What it has to do

**In short:** show what Compulight does on one fast page, let visitors send a message, and meet German legal duties.

**Details**

* A four-screen page, a contact window, a legal notice and a privacy policy.
* The form emails an enquiry. Nothing is stored by the site.
* No cookies, analytics, third-party content or runtime libraries.
* Maintainable by one person who knows HTML, CSS, JavaScript and Python.

## How data moves

**In short:** visitors get ready-made files. Only the contact form runs code on the server.

**Details**

```
public/  --tools/build.mjs-->  dist/  --Cloudflare-->  visitor
                                                         |
                                   POST /api/contact  <--+
                                   worker.js -> functions/api/contact.js -> Brevo -> mailbox
```

* The build writes styles and scripts into each page, adds a content hash to asset file names, and writes a security
  policy that allows exactly that inline code.
* The contact function checks origin, content type, size and field values before it calls the email service. Problems
  are answered with a status code and logged.

## Files

**In short:** edit `public/`; everything else builds, serves or checks it.

**Details**

| Path | Job | Depends on |
| --- | --- | --- |
| `public/index.html`, `styles.css` | The page | `assets/` |
| `public/main.js` | Screen tracking and the two drawings | the page's `.panel`, `.pager`, `canvas[data-flow]` |
| `public/contact.js` | Contact window and sending | `/api/contact` |
| `public/legal/` | Legal pages with their own small style and script | `assets/fonts` |
| `public/_headers` | Security and caching headers, completed by the build | |
| `tools/build.mjs` | `public/` to `dist/` | Node only |
| `tools/serve.mjs` | Local preview with a stand-in for the email service | build, contact function |
| `tools/test-*.mjs` | Checks | Node; the browser test also needs Playwright and Chrome |
| `worker.js`, `wrangler.jsonc` | Cloudflare setup | contact function |

## Choices and what they cost

**In short:** plain files and no dependencies, at the price of a small home-made build step.

**Details**

* **No framework:** nothing to update or learn. Shared pieces (header, footer) are repeated across the three pages.
* **Inlined code:** fewer requests and a faster first paint. The script is sent again with each new page visit.
* **Cut-down fonts:** small downloads. A new special character must be added to the font list, and the browser test
  fails if one is missing.
* **Canvas drawings:** small and sharp at any size. They are harder to edit than images.
* **Names:** variables and functions use `snake_case`. Exceptions are names set by others: browser and Node APIs,
  email-service fields (`replyTo`, `textContent`), setting names (`BREVO_API_KEY`), and CSS classes and HTML ids, which
  use dashes as is usual on the web.
