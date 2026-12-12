# Simplification and maintenance report, 12 December 2026

## Summary

**In short:** the code was already small and fast, so it did not shrink. The work fixed defects, made names and colours
consistent, and added tests and documents.

**Details**

Baseline: commit `859d3f8`. Work is on the local branch `simplify`, one commit per change.

## Changes

**In short:** four real defects fixed, the rest is consistency and safety.

**Details**

| ID | Change | Why | Risk and undo |
| --- | --- | --- | --- |
| 001 | Build and browser tests | Record behaviour first | None |
| 002 | Preview server survives a malformed address | **Defect:** it crashed. Live site unaffected | Low; revert |
| 003 | Unused `.proof` style removed | The sentence it styled is no longer on the page | Low; revert |
| 004 | Privacy policy names Cloudflare, not Cloudflare Pages | **Defect:** wrong statement in a legal text | Low; revert |
| 005 | `snake_case` in server and build code; Pages build variable dropped | Coding rules; the site is a Worker | Low; revert |
| 006 | `snake_case` in page scripts | Readability | Low; screenshots identical |
| 007 | Brand colours only; clearer field borders and pager dots | **Defect:** contrast below 3 to 1 | Small visible change; revert |
| 008 | Short-window layout starts at 620 px | **Defect:** 3 px spill at 861×601 | Low; revert |
| 009 | Header comments on the pages | Coding rules | None |
| 010 | German letters and `§` added to the fonts | **Defect:** legal pages mixed typefaces | Low; revert |

## Before and after

**In short:** same speed and scores; variable names with capitals went from 13 to none.

**Details**

| Measure | Before | After |
| --- | --- | --- |
| Source files (HTML, CSS, JS) | 13 | 15 (two new test files) |
| Production lines | 1129 | 1139 |
| Test lines | 74 | 395 |
| Named functions in production code | 29 | 29 |
| Variables with capital letters | 13 | 0 |
| Runtime dependencies | 0 | 0 |
| Tests | 13 | 31 |
| `dist/` size | 295,376 bytes | 297,219 bytes |
| Home page, gzip | 10,330 bytes | 10,362 bytes |
| Lighthouse, phone and desktop, all four scores | 100 | 100 |
| Phone first paint / largest paint / layout shift | 0.7 s / 1.3 s / 0 | 0.7 s / 1.3 s / 0 |
| Download, phone / desktop | 91 / 96 KiB | 92 / 98 KiB |

The extra download is the added letter shapes.

## Performance method

**In short:** same computer and scripts before and after; no meaningful difference.

**Details**

* Lighthouse: median of 3 runs on a local server that mimics the live headers and compression.
* Processor time per second of viewing (Chrome 158, 1440×900, median of 5 to 7 runs). A single comparison first showed
  the drawing screen going from 50 to 59 ms, so old and new builds were then run alternately three times: old 57 to 68 ms,
  new 56 to 61 ms. The first difference was machine noise.

## Still open

**In short:** a few items need the owner's decision or were outside what could be checked here.

**Details**

* **Motion:** the chip pictograms and drawings loop. The interface guide discourages ambient motion; they are kept
  because removing them would change the design. They stop with the reduced-motion setting.
* **Wording:** the search description says "data centers" while the page says "data-centre". The text was not edited.
* **Repetition:** "Contact us" and "Want to know more?" open the same window.
* **Spam:** `/api/contact` has no rate limit. A Cloudflare rate-limiting rule would add one without code.
* **Request size:** the contact function reads the whole body before rejecting an oversized one.
* **Layout:** `functions/` is a leftover folder name from Cloudflare Pages. Moving it gains little.
