# QA checklist: show-case (Release Notes)

Run on **28 Nov 2026** against the committed site. ✅ = pass · ❌ = fail · ⚪ = not run (with the reason).

**How to re-run:** `npm test` (no dependencies) and `python3 tools/smoke.py` (needs Python Playwright and Chromium). Both also run in GitHub Actions (`.github/workflows/qa.yml`).

## 1. Content honesty

| # | Item | Method | Result |
|---|---|---|---|
| 1.1 | Every test count was taken from running the repo's own suite (164, 41, 40, 30, 20, 17 checks; 2+3+2+3+3 security; Unshaken 10 scenarios / 50 assertions; LeadPilot 44; ops 19) | Ran each suite locally | ✅ |
| 1.2 | No invented metrics, users, awards or testimonials | Manual review of `tools/content.mjs` against READMEs and tests | ✅ |
| 1.3 | Student-built products credit the ByteBusters team at Yewa College, using wording from the repos | Manual review | ✅ |
| 1.4 | Private builds without a test suite show a blue **Spec** stamp (facts about scope), never a green **QA passed** stamp | Manual review | ✅ |
| 1.5 | Known gaps are listed honestly under *Next release* on each public case study | Manual review against the audit | ✅ |
| 1.6 | Live URLs load | Not run: the sandbox network blocks `*.vercel.app`. Pages say "Live link as listed in the repo's README" | ⚪ |

## 2. Privacy and security

| # | Item | Method | Result |
|---|---|---|---|
| 2.1 | **Privacy guard**: no file contains the private venture's name or pages, private dashboard or working-file paths, billing words, client names or private reference codes | `npm test` (terms stored base64 in the test) | ✅ |
| 2.2 | The guard really fails when a forbidden term is added | Added a probe file, saw the test fail, then removed it | ✅ |
| 2.3 | No private source code copied. Private builds are described, not reproduced | Manual review | ✅ |
| 2.4 | No secrets, keys, tokens or `.env` files | `npm test` secret patterns | ✅ |
| 2.5 | No internal admin URLs, private domain paths or family details | Manual review + privacy guard | ✅ |
| 2.6 | Every screenshot opened and checked visually; only public pages used | Manual review (list below) | ✅ |
| 2.7 | Strict CSP with no `unsafe-inline` or `unsafe-eval`; no inline scripts, styles, style attributes or handlers | `npm test` | ✅ |
| 2.8 | HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP | `vercel.json` + `npm test` | ✅ |
| 2.9 | `config.js` only accepts `https://` links, a valid email and digits-only WhatsApp. `site.js` re-validates before rendering, using `textContent` (no `innerHTML`) | `npm test` + code review | ✅ |
| 2.10 | External links use `rel="noopener noreferrer"` | `npm test` | ✅ |

## 3. Accessibility (WCAG 2.2 AA)

| # | Item | Method | Result |
|---|---|---|---|
| 3.1 | `lang="en"`, viewport, unique title, meta description on all 15 pages | `npm test` | ✅ |
| 3.2 | Exactly one `h1` per page; headings never skip a level | `npm test` + browser check on every page | ✅ |
| 3.3 | Skip link is the first Tab stop on every page, at every width and theme | `tools/smoke.py` (120 loads) | ✅ |
| 3.4 | Landmarks: `header`, `nav`, `main`, `footer` on every page; no duplicate ids | Browser check | ✅ |
| 3.5 | Visible focus ring (2px accent, 3px offset) on links, buttons and whole release cards (`:focus-within`) | Browser check | ✅ |
| 3.6 | All images have meaningful `alt`; decorative stamps are `aria-hidden` with a screen-reader text equivalent | `npm test` + review | ✅ |
| 3.7 | Text contrast ≥ 4.5:1 in light and dark (muted 5.6, accent text 5.1, QA green 5.5, spec blue 6.1; dark muted 7.3) | Computed ratios | ✅ |
| 3.8 | Interactive targets ≥ 24px (most are 44px: nav, chips, buttons, theme toggle); only inline footer text links are smaller, which WCAG exempts | Browser check at 375px | ✅ |
| 3.9 | Filter chips use `aria-pressed`, with a polite live region announcing how many releases are shown | Code review | ✅ |
| 3.10 | Theme toggle is a real `button` with a fixed name and `aria-pressed` state | Code review | ✅ |
| 3.11 | `prefers-reduced-motion` turns off reveal, hover motion and the motion demo | CSS review | ✅ |
| 3.12 | Content is visible without JavaScript (reveal effects only apply when JS is on) | CSS review (`.js .reveal`) | ✅ |
| 3.13 | Manual screen-reader pass (NVDA or VoiceOver) | Not run: no screen reader in the sandbox. Semantics were checked programmatically instead | ⚪ |

## 4. Layout, performance and visual QA

| # | Item | Method | Result |
|---|---|---|---|
| 4.1 | No horizontal overflow at 320, 375, 768 and 1366px, light and dark, on all 15 pages | `tools/smoke.py` | ✅ |
| 4.2 | No console errors on any page | `tools/smoke.py` | ✅ |
| 4.3 | No layout shift: every `img` has width and height; a metric-matched fallback font; CLS < 0.02 measured on every load | `npm test` + `tools/smoke.py` | ✅ |
| 4.4 | Self-hosted fonts subset to Latin (about 165 KB total, `woff2`), two preloaded | File sizes | ✅ |
| 4.5 | Images are WebP (desktop 1200px, mobile 390px), below-the-fold images lazy-loaded | File review | ✅ |
| 4.6 | Repo under 6 MB | `npm test` | ✅ |
| 4.7 | Screenshots of every width and theme reviewed by eye and polished (hero balance, ops panel, 320px panels, dark-mode panels) | Manual | ✅ |
| 4.8 | Lighthouse score | Not run: Lighthouse is not installed in the sandbox | ⚪ |

## 5. SEO and sharing

| # | Item | Method | Result |
|---|---|---|---|
| 5.1 | Canonical, Open Graph and Twitter card on every page; 1200×630 OG image | `npm test` + review | ✅ |
| 5.2 | JSON-LD: `Person`, `WebSite` and `ItemList` of `CreativeWork` on home; `CreativeWork` on each case study; all parse | `npm test` | ✅ |
| 5.3 | `sitemap.xml` lists every indexable page and nothing else; `robots.txt` points to it; 404 is `noindex` | `npm test` | ✅ |
| 5.4 | Internal links, assets and `#anchors` resolve; README and docs images resolve | `npm test` | ✅ |

## Screenshots used

- **Fresh captures of public repos:** unshaken, scam-shield, community-voice-ai, naija-career-compass-ai, inflation-explainer, harvest-calendar-naija, apprentice-pathway-explorer, the ByteBusters Studio and Coding Journey pages, and the LeadPilot public trial page.
- **Approved public-page captures:** Code Island, Report Glow (landing page), SIWES Quest (top of page), Ask Olusoji, Brand Elevate.
- **Deliberately excluded:** any dashboard, working-file or private-venture page; the Report Glow maker view (it shows a filled internal report); the hub home page.
