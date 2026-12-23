# Independent QA Report — Phase 4

**Project:** FileSure — A Company's Story  
**Checkpoint commit (Phase 3 baseline):** `d2d5d49`  
**Source JSON:** `data/filings.json` (`3,164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`)  
**Date:** 2026-12-23

---

## 1. Independent Financial Audit (Python `Decimal`)

Every financial year was independently recomputed from raw `data/filings.json` using Python's `decimal.Decimal` and compared against `processFilings.ts`:

| FY | ID | Revenue (INR) | Profit (INR) | Margin | Engine Match |
| --- | --- | ---: | ---: | ---: | --- |
| `2016-17` | `S1014` | `1,840,000` | `-310,000` | `-16.847826%` | Exact match |
| `2017-18` | `S1042` | `9,640,000` | `410,000` | `4.253112%` | Exact match |
| `2018-19` | `S1081` | `21,470,000` | `1,820,000` | `8.476945%` | Exact match (deduped) |
| `2019-20` | `S1129` | `19,830,000` | `-2,260,000` | `-11.396873%` | Exact match |
| `2020-21` | `—` | `Missing` | `Missing` | `Missing` | Exact match (`null`) |
| `2021-22` | `S1171` | `41,290,000` | `2,980,000` | `7.217244%` | Exact match (revised) |
| `2022-23` | `S1204` | `63,800,000` | `5,400,000` | `8.463950%` | Exact match |
| `2023-24` | `S1239` | `891,000` | `77,000` | `8.641975%` | Exact match (flagged) |
| `2024-25` | `S1266` | `112,460,000` | `10,230,000` | `9.096568%` | Exact match (`9.10%`) |

---

## 2. Genuine Defects Discovered & Fixed in Phase 4

1. **WCAG 2.2 AA contrast failure (`axe-core` serious):** `--color-ink-subtle` (`#64748b`) on `--color-surface-subtle` (`#f1f5f9`) fell below `4.5:1` on `26` desktop nodes and `12` mobile nodes. Fixed by darkening `--color-ink-subtle` to `#475569` and `--color-ink-muted` to `#334155`. Re-audit: **0 violations across all 6 tested states**, Lighthouse Accessibility **`100`**.
2. **Upload modal keyboard gap (`DatasetUpload.tsx`):** Missing `Escape` key closing, initial focus move, and focus restoration to `"Load JSON"` button on close. Fixed and verified via Playwright (`modal_escape_closed: true`, `modal_focus_restored: true`).
3. **Unbounded FY range vulnerability (`dates.ts`):** `generateFinancialYearRange` had no span cap for malformed multi-century datasets. Added `MAX_FINANCIAL_YEAR_SPAN = 150` and `1800–2200` year validation; added regression test in `tests/adversarial.test.ts`.
4. **Mobile `FinancialTable` detail parity gap:** Mobile cards lacked the expandable details (revision diff, declared unit, YoY qualification) available on desktop rows. Added expandable `Details` button to mobile cards.
5. **Initial bundle size (`869.38 kB`):** Eagerly imported Recharts in main chunk. Applied `React.lazy` + `Suspense` with fixed-height skeleton; initial chunk dropped to **`395.00 kB` minified (`113.57 kB` gzip)** (`-54.6%`).
6. **Missing SEO meta description (`index.html`):** Added `<meta name="description">`, raising Lighthouse SEO from `82` → `91`.

---

## 3. Automated Verification Summary

- **`npm run typecheck`:** Pass (`EXIT=0`)
- **`npm run lint` (ESLint):** Pass (`EXIT=0`, 0 errors / 0 warnings)
- **`npm test` (Vitest):** **`5` files, `37` passed, `0` failed**
  - `source-integrity.test.ts` (1), `dates-currency.test.ts` (6), `process-filings.test.ts` (15), `edge-cases.test.ts` (8), `adversarial.test.ts` (7)
- **Production E2E (`python tests/e2e/qa_suite.py` against `vite preview --port 4173`):**
  - **`17/17` interactive & security checks passed**
  - **`7/7` viewports (`320`–`1920`) zero horizontal overflow**
  - **`0` duplicate IDs, `0` console errors, `0` page errors, `0` failed network requests**
  - **`axe-core`: `0` violations across all 6 tested states**
- **Reproducible E2E command:**
  ```bash
  npm run preview -- --port 4173 --strictPort
  python tests/e2e/qa_suite.py
  ```

---

## 4. Security & Privacy Review (`npm audit`)

- **App-level checks:** Zero `dangerouslySetInnerHTML`, zero `eval`/`new Function`, uploaded JSON processed 100% locally in browser memory, `5 MB` file-size guard, XSS `<script>`/`<img>` payload safely rendered as text (`xss_not_executed: true`, `xss_rendered_as_text: true`), `__proto__` pollution key safely ignored (`polluted === undefined`).
- **`npm audit` findings (`4` total — NOT force-fixed to avoid breaking upgrades):**
  - `vitest` / `@vitest/mocker` / `tinypool` (`2` critical, `1` moderate): **devDependencies only** (test runner, not shipped in `dist/`).
  - `zod < 4.6.6` (`1` high, `GHSA-mrhx-c7xc-m3w5` — oversized collection memory exhaustion): runtime dependency; mitigated operationally by the `5 MB` client-side file guard and absence of unbounded constrained collections in our schema. Upgrading Zod v3 → v4 is a major breaking version change left for planned maintenance.

---

## 5. Remaining Limitations

- Manual screen-reader testing (NVDA / VoiceOver) was not performed in this environment (not claimed).
- Mobile Lighthouse Performance is `85` (TBT `440 ms`, CLS `0.107`), primarily due to Recharts hydration/SVG layout on throttled mobile CPU; acceptable for a data visualization app with no layout thrash on real desktops (`99`).
- Source dataset ambiguities (`FY 2023-24` declared unit, `S1102`/`S1190` loan dates, missing `FY 2020-21` accounts) remain transparently unresolved.
