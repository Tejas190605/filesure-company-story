# UI & Browser Verification — Phase 3

**Tool:** Local Chromium via Python Playwright against `http://localhost:5173/`  
**Date:** 2026-12-23

---

## 1. Responsive Overflow Matrix (6 Viewports)

| Viewport | `scrollWidth` | `clientWidth` | Horizontal Overflow |
| --- | ---: | ---: | --- |
| `320×740` | `320` | `320` | **None** |
| `375×812` | `375` | `375` | **None** |
| `390×844` | `390` | `390` | **None** |
| `768×1024` | `768` | `768` | **None** |
| `1024×768` | `1024` | `1024` | **None** |
| `1440×900` | `1440` | `1440` | **None** |

---

## 2. Interactive Flow Verification

| Check | Result |
| --- | --- |
| Chart tab switching (`Profit`, `Profit margin`, `Revenue`) | **Pass** |
| FY 2021-22 revision row expansion (`S1166` vs `S1171` diff) | **Pass** |
| Data Quality panel expansion & original evidence display | **Pass** |
| Filing ledger search (`S1239` → `Showing 1 of 19 records`) & clear | **Pass** |
| Timeline year expansion (`FY 2016-17` shows `Incorporation`) | **Pass** |
| Invalid JSON upload shows `role="alert"` and keeps previous dataset | **Pass** |
| Empty `filings: []` JSON renders friendly empty state | **Pass** |
| Reset to sample data restores Tarangini Packaging Private Limited | **Pass** |
| Console errors | **0** |
| Uncaught page errors | **0** |

---

## 3. Screenshots Captured (`docs/screenshots/`)

- `desktop-overview.png` — Initial 1440×900 desktop viewport (header, company identity, 60-second summary, KPI cards).
- `desktop-financials.png` — Interactive Recharts financial visualization & exact INR table.
- `desktop-data-quality.png` — *Behind the numbers* with expanded loan contradiction evidence.
- `mobile-overview.png` — 390×844 mobile viewport overview.
- `mobile-timeline.png` — 390×844 mobile year-by-year timeline.
- `mobile-data-quality.png` — 390×844 mobile data quality section.
- `empty-state.png` — Graceful empty `filings: []` state.
- `invalid-input.png` — Malformed JSON rejection modal preserving previous dataset.

---

## 4. Accessibility Findings

- **Semantic structure:** Landmark `<header>`, `<nav aria-label="Section navigation">`, `<main>`, `<footer>`, logical `<h1>`–`<h3>` hierarchy.
- **Keyboard & focus:** All interactive controls are native `<button>`/`<a>`/`<input>`/`<select>` with visible `:focus-visible` teal outline ring (`2px`).
- **Screen-reader context:** Chart container has descriptive `role="img"` + `aria-label` pointing to the complete accessible table below; upload errors announce via `role="alert"`; expandable rows expose `aria-expanded`.
- **Non-color cues:** Anomalies, losses, revisions, and missing years pair restrained colors with text badges and icons.
- **Motion:** Respects `prefers-reduced-motion: reduce`.
- **Limitation noted:** Automated axe-core / manual screen-reader (NVDA/VoiceOver) audit is recommended for Phase 4 independent QA.

---

## 5. Refinement Pass Completed

Inspected all 8 screenshots directly via image viewer and fixed:
1. Moved the Company Identity sub-band outside the sticky `<header>` so mobile scrolling no longer loses ~38% of vertical viewport height.
2. Tightened vertical spacing in the Summary card so the 4 KPI cards appear cleanly above the fold on 1440×900 desktop.
3. Added missing trailing period before *"Your previous dataset remains active."* in malformed JSON error alerts.
