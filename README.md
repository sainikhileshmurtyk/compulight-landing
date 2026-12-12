# Compulight website

**How to read this file:** every section starts with **In short**. Stop there, or read the **Details** underneath.
This repository is public: keep internal notes and keys out of it.

## What it is

**In short:** a four-screen website with a contact form and German legal pages, built to load very fast.

**Details**

| Screen | Content | Visual |
| --- | --- | --- |
| 1 | Headline and contact button | `flow` render |
| 2 | The problem: power and chip supply, answered for chips by mature processes | Animated power graphics, four pictograms |
| 3 | Higher throughput and greater energy-efficiency | Two live drawings over the `matrix` render |
| 4 | Contact, with links to the legal pages | `emblem` render (the logo in 3D) |

Plus `legal/impressum.html` (legal notice) and `legal/datenschutz.html` (privacy and cookies), each in English and German.

## Look at it on your computer

**In short:** run `npm run preview` and open http://localhost:8788. You can try the form; it prints the message instead
of emailing it.

**Details**

* Needs Node.js. There is nothing to install.
* `npm run preview` builds `dist/` and serves it with the same security policy as the live site. Restart it after edits.
* Double-clicking `public/index.html` also shows the page, but the form cannot send that way.
* `npm test` checks the form's server code, the built pages and the preview server. No email is sent.
* `npm run test:browser` checks the pages in Chrome. See [TESTS.md](TESTS.md).
* How the parts fit together: [ARCHITECTURE.md](ARCHITECTURE.md).

## Put it online

**In short:** Cloudflare runs the site as a Worker called `compulight` and publishes whatever is on the `main` branch.
The contact form also needs a free Brevo account for sending email.

**Details**

1. **Email sending.** Create an account at brevo.com. Add and authenticate the domain `compulight.co` (Brevo shows the DNS
   records to add; keep the existing mail records) and create an API key.
2. **Key.** In Cloudflare: *Workers & Pages > compulight > Settings > Variables and Secrets > Add*, type **Secret**, name
   `BREVO_API_KEY`. (Not under *Build*: the running site cannot see build variables.) Optional: `CONTACT_TO` (where
   messages arrive) and `CONTACT_FROM` (sender); both default to `website@compulight.co`.
3. **Deploy command.** Under *Settings > Build* it must be `npx wrangler deploy`. `wrangler.jsonc` does the rest,
   including the build.
4. **Publish** by merging into `main`.
5. **Test** by sending yourself a message from the live page.

Never put the API key in a file in this repository.

## Make a change later

**In short:** edit the files in `public/`, check them locally, then commit and push.

**Details**

```sh
npm run preview          # look at http://localhost:8788
git add -A
git commit -m "Describe the change"
git push
```

A push to `main` goes live. Pushes to other branches do not change the live site.

## Legal pages: what German law asks for

**In short:** a legal notice and a privacy policy are required, and both are linked at the bottom of the site. No cookie
banner is needed because the site stores nothing on visitors' devices. This is a careful draft, not legal advice.

**Details**

| Requirement | Applies here? | Why |
| --- | --- | --- |
| Legal notice (Impressum), § 5 DDG | Yes | Applies by the purpose of the site, so not having a registered company does not remove it. Name, street address and email are needed; a second quick contact route (the form) is provided |
| Privacy policy, Art. 13 GDPR | Yes | Hosting and the contact form process personal data |
| Cookie consent, § 25 TDDDG | No | No cookies, storage, analytics or third-party content |
| Accessibility statement (BFSG) | No | Aimed at consumer e-commerce; this site sells nothing |
| EU online dispute resolution link | No | The EU platform was shut down in 2025 |

Things to keep true, because the privacy policy promises them:

* Delete enquiries once handled, at the latest 12 months after the last exchange.
* Accept the data processing agreements of Cloudflare and Brevo.
* If you add analytics, embedded video or anything else third-party, update the policy first (you may then need a cookie
  banner).
* If several people run the project together, all of them should be named in the legal notice.

## Speed

**In short:** Google's Lighthouse test gives 100 out of 100 for speed, accessibility, best practice and search, on both
phone and desktop.

**Details**

Measured 11 Dec 2026 on a local copy served like the live site, with Lighthouse's simulated slow phone.

| | Before | After |
| --- | --- | --- |
| Phone: first content shown | 1.0 s | 0.7–0.8 s |
| Phone: main content shown | 1.4 s | 1.3 s |
| Layout jumping while loading (CLS) | 0.018 | 0 |
| Desktop: main content shown | 0.4 s | 0.3 s |
| Desktop download | 130 KB | 96 KB |
| Search score | 92 | 100 |
| Processor busy on the problem screen (slowed 4×) | about 50% | about 25–30% |

What does it: styles and scripts are written into the page by the build; files are cached for a year; images come in three
sizes (AVIF); fonts hold only a short list of characters (basic Latin and German letters); pictograms redraw about 12 times a second; the large animation runs at
30 frames a second on phones and only while visible.

## Changing images, fonts or the logo

**In short:** the artwork sources live in `art/` on the owner's computer, not in this repository. Run
`sh art/export_web.sh` after changing anything there.

**Details**

* Needs ImageMagick and Python with `fonttools` and `brotli`.
* It makes each image at 800, 1000 and 1400 pixels wide, cuts fonts down to basic Latin plus German letters and shrinks
  the logo.
  **If new text uses another character** (an accented letter, an arrow), add it to the `chars` list in the script.
* To re-render artwork:
  `blender -b --factory-startup -P art/render_art.py -- --concept emblem --out <absolute path to art/renders/emblem.png> --width 1600 --height 1280`
  (concepts: `flow`, `matrix`, `fins`, `emblem`).
