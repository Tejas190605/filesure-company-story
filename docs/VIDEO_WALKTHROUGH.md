# Technical Video Walkthrough Guide — FileSure: A Company's Story

**Live URL:** https://filesure-company-story-smoky.vercel.app/  
**Target length:** 7–8 minutes (real screen, face, and voice)

---

## 1. Suggested 7–8 Minute Demo Sequence

1. **0:00 – 0:45 | Problem & Live Overview**
   - Open `https://filesure-company-story-smoky.vercel.app/`.
   - Show the **Company in 60 Seconds** summary and 4 KPI cards (`₹11.25 Cr` revenue, `₹1.02 Cr` profit, `9.10%` margin, `₹45 L` share allotment proceeds).
   - Emphasize: *one-minute clarity for business owners, exact auditability for CAs/lawyers*.
2. **0:45 – 2:15 | Financial Visualization & Honest Missing/Anomalous Data**
   - Switch between **Revenue**, **Profit**, and **Profit margin** tabs.
   - Point out `FY 2020-21` (genuine gap, broken line — never zero).
   - Point out `FY 2021-22` (explicitly revised `S1171` superseding `S1166`); expand the table row to show the exact `+₹10 L` / `-₹1.7 L` diff.
   - Point out `FY 2023-24` (`S1239`): kept strictly as declared (`₹8.91 L` / `₹0.77 L`) with warning annotation — no speculative auto-correction toggle.
3. **2:15 – 3:30 | Year-by-Year Timeline, Directors & Loans**
   - Expand `FY 2016-17` (partial year from `11 Jul 2016`) and `FY 2020-21` (both same-day director events `S1130` & `S1131` preserved).
   - Show **Directors** labeled *per supplied records* and **Annual returns** (3 of 9 years — never claiming non-compliance).
   - Show **Loan records** (`S1102` vs `S1190`): repayment dated before registration → **Status unresolved**.
4. **3:30 – 4:45 | Behind the Numbers & Filing Ledger**
   - Expand **Contradictory loan chronology** and **Mixed monetary units** in *Behind the numbers*.
   - Search `S1239` in **Original filing ledger**, filter by `Annual return`, inspect raw JSON.
5. **4:45 – 5:45 | Custom JSON Upload & Resilience**
   - Open `Load JSON`, paste broken JSON (`{broken`) to show `role="alert"` preserving the previous dataset.
   - Press `Escape` to demonstrate keyboard accessibility and focus restoration.
   - Briefly show `Empty filings` (`{"company":"Empty Co","filings":[]}`) and **Reset to sample data**.
6. **5:45 – 6:45 | Architecture & Code Walkthrough**
   - Open `src/lib/processFilings.ts` and walk through the pure pipeline: `validation` → `deduplication` → `timeline` → `financials` → `anomalies` → `narrative`.
   - Briefly show `src/lib/currency.ts` (decimal string scaling) and `src/lib/dates.ts` (timezone-safe UTC parser, no `new Date(str)`).
7. **6:45 – 7:45 | Testing, Accessibility, AI Transparency & Trade-offs**
   - Show `npm test` (`37/37` passing) and `docs/ACCESSIBILITY_REPORT.md` (`axe-core` caught a genuine `#64748b` contrast issue → fixed to `#475569` → `0` violations, Lighthouse Accessibility `100`).
   - Show `docs/PERFORMANCE_REPORT.md` (`React.lazy` cut initial JS from `869 kB` → `395–424 kB`).
   - Mention `docs/AI_REVIEW_NOTES.md` and `ai-chats/` (unedited transcripts preserved).

---

## 2. Key Architecture & Source Files

- `src/lib/types.ts` — strict TypeScript contracts
- `src/lib/dates.ts` — strict `YYYY-MM-DD` / `DD/MM/YYYY` parser, leap-year & `1800–2200` bounds, `MAX_FINANCIAL_YEAR_SPAN = 150`
- `src/lib/currency.ts` — decimal-string scaling (`rupees × 1`, `lakhs × 100,000`, `crores × 10,000,000`)
- `src/lib/validation.ts` — Zod v4 (`^4.6.7`) runtime validation; quarantines invalid rows without silently substituting zero
- `src/lib/deduplication.ts` — semantic fingerprint deduplication after normalization; quarantines conflicting IDs
- `src/lib/financials.ts` — FY grouping, explicit revision resolution, mixed-unit resolved finding, coverage gaps, YoY qualification
- `src/lib/timeline.ts` — date-sorted timeline (never ID-ordered), director history, share allotment proceeds, loan pairing
- `src/lib/anomalies.ts` — generic revenue discontinuity rules (`≤ 20%` drop, `≥ 5×` rise), original-only filing interval outliers (excludes revised `S1171`), negative profit notes
- `src/lib/narrative.ts` — deterministic plain-English summary with zero invented causes
- `src/lib/processFilings.ts` — unified orchestrator returning full provenance
- `src/App.tsx` — `React.lazy` code-split `FinancialChart` with fixed-height skeleton + `ErrorBoundary`

---

## 3. Actual Test & Verification Numbers

- `npm run typecheck`: Pass (`strict` + `noUncheckedIndexedAccess`)
- `npm run lint`: Pass (`0` errors, `0` warnings)
- `npm test`: `5` files, **`37` passed, `0` failed**
- Live E2E (`tests/e2e/qa_suite.py` on Vercel URL): **`17/17` checks passed**, **`7/7` viewports zero overflow**, **`0` `axe-core` violations**, `0` console/page/network errors
- Live Mobile Lighthouse: Performance **`87`**, Accessibility **`100`**, Best Practices **`96`**, SEO **`100`**
- Local Desktop Lighthouse: Performance **`99`**, Accessibility **`100`**, Best Practices **`96`**, SEO **`91`**
- Production audit (`npm audit --omit=dev`): **`0` vulnerabilities** (after upgrading `zod` to `4.6.7`)
- Source JSON: `data/filings.json` untouched (`3,164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`)

---

## 4. Likely Technical Interview Questions & Answers

**Q: Why didn't you auto-correct FY 2023-24 (`S1239`) from lakhs to crores?**  
Because the JSON declares `unit: "lakhs"`. Although its `8.64%` margin and adjacent years make a `lakhs`-vs-`crores` typo plausible, we cannot *prove* it from this file alone. Silently multiplying by `100` would fabricate financial records. We display the declared value (`₹8.91 L`) and surface the hypothesis transparently.

**Q: How did you avoid floating-point errors when converting crores/lakhs to INR?**  
`convertToInr()` in `src/lib/currency.ts` scales the decimal string directly by shifting digits (`5` places for lakhs, `7` for crores) instead of multiplying binary floats like `198.3 * 100000`.

**Q: Why not use `new Date(str)` for date parsing?**  
JS `Date` parsing treats `DD/MM/YYYY` inconsistently across locales and introduces timezone shifts. `parseFilingDate()` uses strict regexes, real leap-year calendar validation, and `Date.UTC` solely for integer day differences.

**Q: What happens if a user uploads 10,000 records or malicious HTML?**  
`processFilings()` processes 10,000 records in `~19 ms`. The ledger paginates (`15` rows/page), timeline paginates (`12` years/page), charts cap visible bars (`24` years), and file uploads enforce a `5 MB` guard. React escapes all text nodes by default — HTML/script payloads render safely as plain text.

**Q: What real bugs did you catch during testing?**  
1. TypeScript discriminated-union narrowing error (`TS2339`) in `deduplication.ts`
2. Oversized sticky header eating ~38% of mobile scroll height (caught via Playwright screenshot)
3. WCAG AA `color-contrast` violation on `#64748b` slate chips/headers (caught via `axe-core`, fixed to `#475569`)
4. Missing `Escape` key dismissal and focus restoration on `DatasetUpload` modal
5. Unbounded financial-year range span in `dates.ts` (capped to `150` years)
6. Runtime Zod advisory `GHSA-mrhx-c7xc-m3w5` (fixed by upgrading to `zod@4.6.7`)
