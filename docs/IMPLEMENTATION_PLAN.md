# Implementation Plan — A Company's Story

**Phase 1 Status:** Complete (investigation, audit, expected results, architecture & test plan).  
**Phase 2:** Do **not** begin until the user reviews and approves Phase 1 findings.

---

## 1. FileSure Brand & Design Direction

> **Note on inspection:** Direct automated HTTP fetch of `https://www.filesure.in/` returned `403 Forbidden`, so this direction is grounded in public search metadata (`filesure.in` positioning: *"Company data, made usable"*, developer-first MCA compliance intelligence, high-contrast minimal aesthetic, transparent metrics) and editorial financial/legal UI best practices for Indian CAs, lawyers, and business owners. We do not claim exact CSS hex codes from `filesure.in`.

### Audience & Tone
- **Business owners (1-minute scan):** Plain English/Indian financial wording (`₹11.25 Cr`, `₹1.02 Cr`, `9.1% margin`), zero jargon dumps, immediate takeaway at the top.
- **Chartered Accountants & Lawyers (forensic trust):** Clear distinction between *Financial Year* and *Filing Date*, explicit `Revised` vs `Superseded` lineage, exact source Filing IDs, conservative wording (*"unresolved"*, *"not in dataset"*, never accusing non-compliance).

### Visual Aesthetic: "Clean Compliance Editorial"
- **Palette:** Crisp light canvas (off-white `#F8FAFC` / pure white `#FFFFFF` cards) for daytime office readability and PDF/print clarity; deep ink slate (`#0F172A`) primary typography; restrained trust blue/indigo accent (`#1D4ED8` / `#334155` structural accents); semantic status hues used *strictly* for meaning:
  - Positive / Profitable: Deep emerald (`#047857`)
  - Loss / Contradiction: Muted crimson (`#B91C1C`)
  - Warning / Suspected Anomaly / Missing: Warm amber (`#B45309`)
  - Informational / Revised / Deduped: Slate-blue (`#1D4ED8`)
- **Typography:** Clean geometric sans (`Inter`) for UI/prose + tabular numerals (`font-variant-numeric: tabular-nums`) for **every** rupee figure, percentage, date, and ID so columns align effortlessly; monospace (`JetBrains Mono` / system mono) strictly for filing IDs (`S1266`).
- **Density & Polish:** Subtle hairline borders (`1px solid #E2E8F0`), minimal shadows, generous whitespace, zero flashy SaaS gradients or clutter. Print-friendly styles as a bonus for CAs/lawyers.

---

## 2. Proposed User Experience (1-Minute Story Flow)

Designed **mobile-first** (360–430px phones) scaling cleanly to laptops (1280–1440px+):

1. **Header & Identity Bar**
   - Company name (`Tarangini Packaging Private Limited`), incorporation date (`11 Jul 2016`), fictional-data disclaimer pill (*"Fictional sample dataset"*), and a compact **"Load Custom JSON"** / **Upload / Paste** trigger (so the app demonstrably handles empty, malformed, and very long inputs interactively).
2. **Above-the-Fold "One-Minute Summary" (Hero)**
   - Plain-language 2–3 sentence executive brief generated dynamically from normalized data (no hardcoded company prose!).
   - 4 concise KPI cards:
     - **Latest Revenue** (`₹11.25 Cr` · `FY 2024-25`)
     - **Latest Profit** (`₹1.02 Cr` · `9.1% margin`)
     - **Data Alerts** (`4 items` — jumps to Data Quality section)
     - **Loan Status** (`Unresolved` — conflicting dates)
3. **Revenue, Profit & Margin Chart**
   - Dual-mode responsive visualization (Bar/Line toggle or Revenue + Profit grouped bars + Margin view).
   - **Honest visual grammar:**
     - `FY 2020-21`: Explicitly rendered empty slot (`No filing`) — *broken line / blank gap*, never `0`.
     - `FY 2021-22`: Uses revised `S1171`, annotated with small `R` marker (`Revised`).
     - `FY 2023-24`: Uses declared `₹8.91 L` with **amber warning marker** and callout (`Possible unit error`). Any explanatory crores comparison lives strictly inside **expandable Data Quality details** and never alters canonical metrics, charts, summaries, or growth calculations.
   - Mobile-friendly tooltips (tap-to-inspect, no hover-only traps).
4. **Year-by-Year Story Timeline**
   - Ordered chronologically by Financial Year (`FY 2016-17` → `FY 2024-25`), showing financial metrics alongside key corporate events (Incorporation, Share Allotment, Director Transition, Loans, Revisions) and filing dates.
   - Progressive disclosure: each year card shows the scannable headline + expandable source record details (`ID`, `filed` date, raw `unit`, raw `revenue`/`profit`).
5. **People, Capital & Loans Snapshot**
   - 3 clean cards: **Directors** (current inferred + change history), **Equity & Shareholders** (initial capital, ₹45 L allotment, 3 available annual returns), **Loans / Charges** (side-by-side conflicting `S1102` vs `S1190` with amber/red warning — never asserting repaid or outstanding).
6. **Data Quality & Transparency Report**
   - Dedicated, trustworthy ledger listing every detected issue grouped by severity (`Critical`, `Conflict`, `Incomplete`, `Normalized`), exact Filing IDs, raw evidence, deterministic fix vs unresolved uncertainty, and how it affected the charts.
7. **Collapsible Full Filing Ledger (Audit Table)**
   - Searchable / filterable by `form` and status (`Canonical`, `Superseded`, `Duplicate`, `Flagged`).
   - Horizontal scroll with sticky ID column on mobile; supports pagination / virtualized rendering for **very long inputs** (e.g., 5,000+ records).
8. **Input Handling States (Empty / Malformed / Very Long)**
   - **Empty file / `filings: []`:** Friendly empty state explaining what was received, zero NaN/crash.
   - **Malformed JSON / invalid schema:** Structured error card pinpointing the exact parse/validation error without white-screening; option to reset to sample dataset.
   - **Very long inputs:** Pagination/windowing on filing ledger, clamped/scrollable chart containers, non-blocking parsing with capped preview summaries and `truncate` / `break-words` for ultra-long company names, lender names, or director lists.

---

## 3. Recommended Technical Architecture

**Stack:** **Vite + React 19 + TypeScript + Tailwind CSS + Zod + Vitest** (100% static client-side bundle — instant loads, zero backend maintenance, free hosting). Charting library can be added in Phase 3 UI.

```text
src/
├── data/                # Copies/imports data/filings.json read-only (original preserved byte-for-byte)
├── lib/
│   ├── schema.ts        # Strict runtime validation & TypeScript types (no uncaught crashes)
│   ├── normalize.ts     # Pure forensic pipeline: dates, units, dedupe, revisions, anomalies
│   ├── format.ts        # Indian numbering (Lakhs/Crores/INR), dates, percentages, safe truncation
│   └── narrative.ts     # Deterministic template-based plain-English story builder
├── components/
│   ├── Header.tsx
│   ├── ExecutiveSummary.tsx
│   ├── FinancialsChart.tsx
│   ├── YearTimeline.tsx
│   ├── GovernanceCards.tsx
│   ├── DataQualityPanel.tsx
│   ├── FilingLedger.tsx
│   ├── DataInputModal.tsx
│   └── ErrorBoundary.tsx
├── App.tsx
└── main.tsx
tests/
├── normalize.test.ts    # Full forensic pipeline verification against EXPECTED_RESULTS.md
├── edge-cases.test.ts   # Empty, malformed, unknown units, conflicting dupes, 10,000+ records
├── format.test.ts       # Indian INR formatting, rounding, negative numbers, margins
└── source-integrity.test.ts # Asserts data/filings.json SHA-256 is byte-for-byte unchanged
```

### Key Engineering Decisions
- **Pure, side-effect-free pipeline (`src/lib/normalize.ts`):** All forensic logic is isolated from React UI, making it 100% deterministically unit-testable and reusable for any uploaded JSON.
- **Decimal-safe arithmetic:** Avoid floating-point artifacts when converting `lakhs`/`crores` to integer INR (`Math.round(val * multiplier)` using exact integer scaling for decimals).
- **Generic anomaly detection (no hardcoded IDs!):**
  - Dedupe by `id` + normalized payload (flagging *conflicting* duplicate IDs separately).
  - Revision resolution by `financial_year` + `note: "Revised"` / latest `filed` date.
  - Suspected unit-label mismatch detection (e.g., ≥10× jump/drop accompanied by a unit switch and stable margin, or reversible by a `100×` factor).
  - Loan chronology conflict detection (repayment dated prior to registration for matching lender & amount).
  - Date parser supporting ISO `YYYY-MM-DD` and unambiguous `DD/MM/YYYY`, flagging ambiguous (`04/05/2020`) or invalid calendar dates (`2023-02-30`).
- **Performance for very long inputs:** Single-pass O(n log n) normalization, paginated/windowed filing table (`50` rows/page default), memoized chart series (`useMemo`), graceful text clamping.

### Deployment (Free Hosting)
- **Primary recommendation:** **Vercel** or **Cloudflare Pages** (zero-config Vite static deploy, automatic HTTPS, custom/clean `.vercel.app` or `.pages.dev` URL, instant GitHub CI deploys).
- **Alternative:** **GitHub Pages** via GitHub Actions workflow (`dist/` artifact).

---

## 4. Proposed Automated Test Suite (`Vitest` + React Testing Library)

1. **Source Data Integrity (`tests/source-integrity.test.ts`)**
   - Verifies `data/filings.json` byte length (`3164`) and SHA-256 hash remain untouched.
2. **Exact Forensic Normalization (`tests/normalize.test.ts`)**
   - Asserts `19` raw records, `18` unique IDs, `8` unique filing types.
   - Asserts `S1081` (`29/10/2019` & `2019-10-29`) collapses to 1 canonical record with `duplicateCount === 2`.
   - Asserts FY 2021-22 resolves to `S1171` (`41,290,000` / `2,980,000`), marking `S1166` superseded with exact delta (`+1,000,000` / `-170,000`).
   - Asserts exact normalized INR, profit margins, and YoY deltas match `docs/EXPECTED_RESULTS.md`.
   - Asserts `FY 2020-21` is inserted as `missing` (`null`, never `0`) and `FY 2021-22` YoY is `null`.
   - Asserts `FY 2023-24` (`S1239`) retains declared INR (`891,000` / `77,000`) AND triggers the suspected 100× unit-mismatch warning.
   - Asserts latest reported revenue (`112,460,000`) and profit (`10,230,000`) from `S1266` (`FY 2024-25`).
   - Asserts `S1102` / `S1190` triggers the loan chronology conflict with status `unresolved`.
   - Asserts the `6` `null` `financial_year` values are classified as legitimate event filings.
   - Asserts timeline sorting fixes the 2 array-order inversions (`S1130`/`S1131` and `S1190`).
3. **Edge-Case & Resilience Tests (`tests/edge-cases.test.ts`)**
   - Empty string, `{}`, `{"company": "X", "filings": []}` → clean empty state, zero throws/NaNs.
   - Malformed JSON, wrong top-level types, missing `id`/`form`, invalid calendar date (`2023-02-30`), ambiguous slash date (`03/04/2021`), unknown monetary unit (`"millions"`), negative/zero revenue (`margin = null`, no division by zero).
   - Conflicting duplicate IDs (same `id`, different `revenue`) → flagged as conflict, NOT silently deduplicated.
   - Very long inputs: `5,000` filing records, `500`-char company/director/lender strings → parses quickly without throwing or overflowing.
4. **Formatting & UI Smoke Tests (`tests/format.test.ts` + component render)**
   - Indian numbering formatting (`₹11.25 Cr`, `₹8.91 L`, `-₹22.60 L`, `₹1,00,000`).
   - Full `<App />` render checks key sections, accessibility roles, and zero console errors.
