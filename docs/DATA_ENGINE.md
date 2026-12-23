# Data-Processing Engine — `src/lib/`

**Project:** FileSure — A Company's Story  
**Phase:** Phase 2 (pure TypeScript engine, runtime validation, Vitest tests, minimal dev shell)  
**Source integrity:** `data/filings.json` preserved byte-for-byte (`3,164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`)

---

## 1. Processing Architecture

All processing is implemented as pure, deterministic functions under `src/lib/` with zero backend, zero AI API calls, and zero hardcoded filing IDs or expected outputs.

```text
unknown input (JSON string | object)
  └─ validation.ts      (Zod top-level + per-form validation, dates, currency, untrusted-input safety)
       └─ deduplication.ts  (semantic dedupe by ID after normalization; conflicting IDs quarantined)
            └─ timeline.ts      (date-sorted timeline, directors, share allotments, loan pairs)
                 └─ financials.ts    (FY grouping, explicit revision resolution, coverage gaps, YoY)
                      └─ anomalies.ts     (generic revenue discontinuity, filing interval, loss notes)
                           └─ narrative.ts     (deterministic business-English summary)
                                └─ processFilings.ts (unified provenance-preserving output)
```

Supporting modules:
- `src/lib/types.ts` — strict TypeScript contracts for records, findings, series, events, stats.
- `src/lib/dates.ts` — strict `YYYY-MM-DD` / `DD/MM/YYYY` parser, leap-year calendar validation, timezone-safe UTC day difference, Indian FY (`Apr–Mar`) helpers.
- `src/lib/currency.ts` — decimal-string scaling (`rupees × 1`, `lakhs × 100,000`, `crores × 10,000,000`) to avoid IEEE-754 floating-point drift.
- `src/lib/format.ts` — Indian numbering (`₹11,24,60,000`, `₹11.25 Cr`, `₹8.91 L`), percentage, display date, and safe truncation formatters.

---

## 2. Normalization, Deduplication & Revision Rules

### 2.1 Date Normalization (`dates.ts`)
- Accepts only explicit `YYYY-MM-DD` and `DD/MM/YYYY` strings; rejects ambiguous/unsupported formats and impossible calendar dates (e.g. `2023-02-29`, `2023-04-31`, `1900-02-29`).
- Does **not** use `new Date(string)` parsing to prevent locale ambiguity and timezone shifts.
- Preserves raw date strings (`rawFiled`) for full provenance.
- Sorts timelines chronologically by normalized `filedDate` with stable `rawIndex` tie-breaking for same-day events. Does **not** infer chronology from filing IDs.

### 2.2 Currency Normalization (`currency.ts`)
- Converts only explicitly declared units (`rupees`, `lakhs`, `crores`). Unknown or missing units reject the record rather than guessing.
- Never infers units from number magnitude and never silently alters suspected unit errors.
- Preserves `unit`, `rawRevenue`, `rawProfit` alongside `revenueInr` and `profitInr`.

### 2.3 Duplicate Handling (`deduplication.ts`)
- Groups normalized records by `id` and compares semantic fingerprints *after* date and currency normalization.
- **Exact semantic duplicate** (e.g., `S1081` appearing as `29/10/2019` and `2019-10-29`): collapses to 1 canonical record (preferring ISO date format), retains both raw records for auditability, and logs a `resolved_duplicate_or_revision` finding.
- **Conflicting duplicate ID**: never silently overwrites either record; quarantines both from canonical aggregations and logs an `unresolved_chronology_contradiction` finding.
- Unrelated same-day events with distinct IDs are never deduplicated.

### 2.4 Financial Account Selection (`financials.ts`)
- Groups accounts strictly by `financial_year` (`YYYY-YY`), never by filing calendar year.
- Uses explicit revision evidence (`note` matching `Revised` / `Restated` / `Amended` and not dated earlier than original) to select canonical accounts.
- For FY 2021-22: selects `S1171` (`₹4,12,90,000` revenue / `₹29,80,000` profit) over `S1166` (`₹4,02,90,000` / `₹31,50,000`), preserving `S1166` as superseded with exact deltas (`+₹10,00,000` revenue, `-₹1,70,000` profit).
- Multiple candidate accounts without a single unambiguous explicit revision are marked **`ambiguous`** (never blindly overwritten with the latest filing).

---

## 3. Financial Calculations & Anomaly Detection Rules

- **Profit margin:** `profitInr / revenueInr × 100` only when `revenueInr > 0` and both values are finite; otherwise `null`. Negative profits compute accurately.
- **Financial-year coverage:** Generates the full inclusive sequence from earliest to latest FY present. Missing FYs have `status: "missing"` and `null` financial values (never `0`).
- **YoY comparisons:** Calculated only between consecutive reported FYs. Qualified when the prior FY is a partial first year or flagged as an anomaly.
- **Generic anomaly rules (`anomalies.ts`):**
  - `SHARP_REVENUE_DROP`: revenue `≤ 20%` of prior consecutive reported year (`-80%` or worse). Checks margin comparability (within `5 pp`), unit changes, and subsequent sharp rebound to note whether a unit-label mismatch is *one possible unverified hypothesis*. Never multiplies values by `100`.
  - `SHARP_REVENUE_RISE`: revenue `≥ 5×` prior consecutive reported year (excluding rises from a partial first operating year). Explicitly warns against reading rebounds after an anomalous drop as confirmed organic growth.
  - `FILING_INTERVAL_OUTLIER`: filing interval `≥ 45` days longer than the median across supplied accounts. Reported neutrally as an informational observation (never described as legally late or non-compliant).
  - `REPORTED_LOSS_YEAR`: negative profit years logged strictly as informational business observations, not data errors.

### Data Quality Classification Taxonomy
1. `resolved_normalization`
2. `resolved_duplicate_or_revision`
3. `data_coverage_gap`
4. `unresolved_financial_anomaly`
5. `unresolved_chronology_contradiction`
6. `informational_business_observation`
7. `source_metadata_limitation`

No arbitrary risk scores, confidence percentages, or company health ratings are generated.

---

## 4. Edge-Case Behaviour & Unresolved Uncertainties

- **Untrusted input safety:** Uses `JSON.parse` + Zod runtime validation; never executes input content.
- **Partial resilience:** Invalid individual records are quarantined in `rejectedRecords` while valid records continue processing.
- **Empty / invalid JSON / missing schema:** Returns structured `ok: false` with actionable findings and zero uncaught exceptions.
- **Scale:** Handles `10,000` synthetic records in a single test run cleanly with `O(n log n)` sorting and `O(n)` grouping.
- **Remaining uncertainties in `data/filings.json`:**
  - Whether `FY 2023-24` (`S1239`) represents a real contraction or a unit-label mismatch (`lakhs` vs `crores`).
  - Whether loan records `S1102` and `S1190` refer to the same loan, contain a date discrepancy, or involve delayed registration (status kept strictly unresolved).
  - Why `FY 2020-21` accounts and 6 annual returns are absent from the supplied dataset.
  - Business causes behind the FY 2019-20 loss, FY 2021-22 revision, and FY 2020 director transition.
  - Share face value vs securities premium split and investor identities for `S1077`.

---

## 5. Verification Results

Commands executed after resolving the discriminated-union narrowing in `src/lib/deduplication.ts`:
- `npm run typecheck` (`tsc --noEmit`) — verify output in Phase 2 report.
- `npm test` (`vitest run`) — 4 test files, 27 tests covering source SHA-256 integrity, date/leap-year/currency/formatting, all 9 official FY rows and forensic checks, and 8 synthetic edge-case suites including `10,000` records.
- `npm run build` (`tsc --noEmit && vite build`) — verify output in Phase 2 report.
