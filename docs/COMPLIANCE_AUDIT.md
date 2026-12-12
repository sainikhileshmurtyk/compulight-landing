# Rule compliance audit, 12 December 2026

## Result

**In short:** the rules are met except for process shortfalls, looping motion, and checks that need other devices.

**Details**

Status values: COMPLIANT, PARTIALLY, NON-COMPLIANT, N/A, UNVERIFIED. Sources: **Code** = `ai-coding-agent-rules.md`,
**UI** = the guide on interfaces that do not look machine-generated and `anti-LLM-slop-design.md`, **Style** = the brand and pitch deck style
guides, **Task** = the simplification brief, **Folder** = this folder's working rules.

## Code and process

**In short:** met, with the plan written after the changes and no second reviewer.

**Details**

| Source | Rule | Before | Change and proof | Status |
| --- | --- | --- | --- | --- |
| Code | Standard library first, no extra dependencies | Met | None added | COMPLIANT |
| Code | `snake_case` variables | 13 with capitals | 005, 006; exceptions in ARCHITECTURE.md | COMPLIANT |
| Code | No single-use helpers, flat code | A few small named helpers | Kept: they make the build and drawings readable | PARTIALLY |
| Code | Validate input at the edges | Met | 13 tests | COMPLIANT |
| Code | File headers and two-tier comments | Pages lacked headers | 009 | COMPLIANT |
| Code | Errors are explicit | Preview server could crash | 002 | COMPLIANT |
| Code | ARCHITECTURE.md before code | Missing | Written, but after the changes | PARTIALLY |
| Code | TESTS.md with real results | Missing | Written | COMPLIANT |
| Task | Recoverable checkpoint, small changes | | Branch `simplify`, ten commits | COMPLIANT |
| Task | Test before and after, one log per change | | `docs/test-logs/`; 002, 007, 008, 010 wrote a failing test first | COMPLIANT |
| Task | Measure speed claims | | Report, "Performance method" | COMPLIANT |
| Task | Independent adversarial review | | Self-review and tests only | PARTIALLY |
| Folder | Markdown as "In short" then "Details" | Met | New documents follow it | COMPLIANT |

## Interface and style

**In short:** colours, contrast, fonts and states are in order; looping motion is the open point.

**Details**

| Source | Rule | Before | Change and proof | Status |
| --- | --- | --- | --- | --- |
| Style | Documented colours only | Six others | 007, tested | COMPLIANT |
| Style | Space Grotesk and Inter | Fell back for German letters | 010, tested | COMPLIANT |
| Style | Headings state conclusions | Met on problem and performance screens | Wording unchanged | COMPLIANT |
| UI | Contrast (text 4.5, controls 3) | Fields and dots too faint | 007, tested; quiet buttons are identified by their text | COMPLIANT |
| UI | Loading, error, success and long-input states | Present | Tested; lengths are limited | COMPLIANT |
| UI | Keyboard use and focus | Present | Tested for pager and contact window | COMPLIANT |
| UI | Nothing clipped or overflowing | One 3 px spill | 008, tested | COMPLIANT |
| UI | No ambient or decorative motion | Looping pictograms and drawings | Not changed; needs the owner's decision | NON-COMPLIANT |
| UI | Every element earns its place | Background renders are decoration | Kept as part of the approved design | PARTIALLY |
| UI | No marketing filler or repeated actions | "We'd love to hear from you"; two contact labels | Approved wording, not edited | PARTIALLY |
| UI | No eyebrows, emoji, card soup, fake activity | Met | | COMPLIANT |
| UI | Screen readers, Safari, Firefox, real phones | | Not tested here | UNVERIFIED |
| Style | Figure scripts and slide-deck syntax | | Deck tooling, not used by a website | N/A |
