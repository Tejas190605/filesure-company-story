# Data Audit Report — `data/filings.json`

**Subject:** Tarangini Packaging Private Limited (fictional dataset)  
**Source File:** `data/filings.json`  
**Official Source URL:** `https://careers.filesure.in/public/data/filings.json`  
**Byte-for-Byte Integrity:** Verified exact match between local file and official source URL  
- **Size:** `3,164` bytes (no UTF-8 BOM, `LF` line endings, `167` lines)  
- **SHA-256:** `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`  
**Audit Date:** 2026-12-23  
**Phase:** Phase 1 — Investigation Only (no application code written; source JSON untouched)

---

## 1. Complete Source Inventory

### 1.1 Top-Level JSON Schema

| Key | Type | Value / Structure |
| --- | --- | --- |
| `note` | `string` | `"This company and every figure are made up."` |
| `company` | `string` | `"Tarangini Packaging Private Limited"` |
| `filings` | `array<object>` | `19` filing objects (`18` unique `id` values) |

### 1.2 Record Counts & Unique Filing Types

- **Total raw records:** `19`
- **Unique filing IDs:** `18` (`S1081` appears twice)
- **Unique filing types (`form`):** `8`
- **ID format:** All 19 records match `^S\d{4}$`, ranging from `S1001` to `S1266`, monotonically non-decreasing in raw array order.

| Filing Type (`form`) | Count | Unique IDs | Schema Keys (sorted) |
| --- | ---: | ---: | --- |
| `Accounts` | 10 | 9 | `filed`, `financial_year`, `form`, `id`, `profit`, `revenue`, `unit` (plus optional `note` on `S1171`) |
| `Annual return` | 3 | 3 | `filed`, `financial_year`, `form`, `id`, `shareholders` |
| `Director joined` | 1 | 1 | `filed`, `financial_year`, `form`, `id`, `name` |
| `Director left` | 1 | 1 | `filed`, `financial_year`, `form`, `id`, `name` |
| `Incorporation` | 1 | 1 | `capital_inr`, `directors`, `filed`, `financial_year`, `form`, `id` |
| `Loan registered` | 1 | 1 | `amount_inr`, `filed`, `financial_year`, `form`, `id`, `lender` |
| `Loan repaid` | 1 | 1 | `amount_inr`, `filed`, `financial_year`, `form`, `id`, `lender` |
| `Share allotment` | 1 | 1 | `filed`, `financial_year`, `form`, `id`, `raised_inr`, `shares` |
| **Total** | **19** | **18** | — |

### 1.3 Complete Field-Level Schema & Types

| Field | Presence (out of 19) | Observed Types | Notes |
| --- | ---: | --- | --- |
| `id` | 19 | `string` | Format `S####`; duplicated once (`S1081`) |
| `form` | 19 | `string` | 8 distinct enum-like values |
| `filed` | 19 | `string` | 18 ISO (`YYYY-MM-DD`), 1 DD/MM/YYYY (`29/10/2019`) |
| `financial_year` | 19 | `string \| null` | 13 strings (`YYYY-YY`), 6 `null` (event-based forms) |
| `unit` | 10 | `string` | `Accounts` only: `"rupees"` (1), `"lakhs"` (8), `"crores"` (1) |
| `revenue` | 10 | `int \| float` | `Accounts` only; all positive |
| `profit` | 10 | `int \| float` | `Accounts` only; 2 negative (`S1014`, `S1129`) |
| `note` | 1 | `string` | `Accounts` only (`S1171`: `"Revised"`) |
| `shareholders` | 3 | `int` | `Annual return` only |
| `directors` | 1 | `array<string>` | `Incorporation` only |
| `capital_inr` | 1 | `int` | `Incorporation` only |
| `shares` | 1 | `int` | `Share allotment` only |
| `raised_inr` | 1 | `int` | `Share allotment` only |
| `lender` | 2 | `string` | Loan forms only |
| `amount_inr` | 2 | `int` | Loan forms only |
| `name` | 2 | `string` | Director change forms only |

### 1.4 Full Record-by-Record Ledger (Raw Array Order)

| # | ID | Form | Raw `filed` | Parsed `filed` | `financial_year` | Key Payload | Initial Flag(s) |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 0 | `S1001` | Incorporation | `2016-07-11` | `2016-07-11` | `null` | `directors: [Meera Joshi, Arvind Rao]`, `capital_inr: 100000` | Legitimate `null` FY; partial FY 2016-17 start |
| 1 | `S1014` | Accounts | `2017-10-28` | `2017-10-28` | `2016-17` | `unit: rupees`, `rev: 1840000`, `prof: -310000` | Unit `rupees`; initial-year loss; partial FY (264 days) |
| 2 | `S1015` | Annual return | `2017-11-26` | `2017-11-26` | `2016-17` | `shareholders: 2` | Clean |
| 3 | `S1042` | Accounts | `2018-10-30` | `2018-10-30` | `2017-18` | `unit: lakhs`, `rev: 96.4`, `prof: 4.1` | Unit changed `rupees` → `lakhs` |
| 4 | `S1043` | Annual return | `2018-11-29` | `2018-11-29` | `2017-18` | `shareholders: 2` | Clean |
| 5 | `S1077` | Share allotment | `2019-02-15` | `2019-02-15` | `null` | `shares: 15000`, `raised_inr: 4500000` | Legitimate `null` FY; no face value/premium or allottee list |
| 6 | `S1081` | Accounts | `29/10/2019` | `2019-10-29` | `2018-19` | `unit: lakhs`, `rev: 214.7`, `prof: 18.2` | **Non-ISO date**; **Duplicate ID** (first of 2) |
| 7 | `S1081` | Accounts | `2019-10-29` | `2019-10-29` | `2018-19` | `unit: lakhs`, `rev: 214.7`, `prof: 18.2` | **Duplicate ID** (second of 2; identical after date normalization) |
| 8 | `S1102` | Loan registered | `2020-01-20` | `2020-01-20` | `null` | `lender: Sample Bank`, `amount_inr: 12000000` | Legitimate `null` FY; **Loan chronology conflict** vs `S1190` |
| 9 | `S1129` | Accounts | `2021-01-12` | `2021-01-12` | `2019-20` | `unit: lakhs`, `rev: 198.3`, `prof: -22.6` | Filed later than usual (287 days post-FY end); swing to loss; **Out-of-order** vs `S1130`/`S1131` |
| 10 | `S1130` | Director left | `2020-12-02` | `2020-12-02` | `null` | `name: Arvind Rao` | Legitimate `null` FY; **Array order inversion** (`-41` days vs `S1129`) |
| 11 | `S1131` | Director joined | `2020-12-02` | `2020-12-02` | `null` | `name: Farah Khan` | Legitimate `null` FY; same-day director transition |
| 12 | `S1166` | Accounts | `2022-10-27` | `2022-10-27` | `2021-22` | `unit: lakhs`, `rev: 402.9`, `prof: 31.5` | **Superseded** original accounts for FY 2021-22 |
| 13 | `S1171` | Accounts | `2022-12-15` | `2022-12-15` | `2021-22` | `unit: lakhs`, `rev: 412.9`, `prof: 29.8`, `note: "Revised"` | **Revised accounts** (supersedes `S1166`) |
| 14 | `S1190` | Loan repaid | `2019-06-30` | `2019-06-30` | `null` | `lender: Sample Bank`, `amount_inr: 12000000` | Legitimate `null` FY; **Severe chronology conflict** (`204` days before `S1102`); **Array order inversion** (`-1264` days vs `S1171`) |
| 15 | `S1204` | Accounts | `2023-10-29` | `2023-10-29` | `2022-23` | `unit: crores`, `rev: 6.38`, `prof: 0.54` | Unit changed `lakhs` → `crores` |
| 16 | `S1205` | Annual return | `2023-11-28` | `2023-11-28` | `2022-23` | `shareholders: 5` | Clean (`+3` shareholders since FY 2017-18) |
| 17 | `S1239` | Accounts | `2024-10-30` | `2024-10-30` | `2023-24` | `unit: lakhs`, `rev: 8.91`, `prof: 0.77` | **CRITICAL suspected 100× unit-label mismatch** (`lakhs` declared vs `crores`-scale numbers) |
| 18 | `S1266` | Accounts | `2025-10-30` | `2025-10-30` | `2024-25` | `unit: lakhs`, `rev: 1124.6`, `prof: 102.3` | Latest reported accounts; unit `lakhs` |

### 1.5 Chronological Validation (`filed` Date Order vs Raw Array Order)

All 19 dates parse to **valid calendar dates** (no impossible dates like `2023-02-30` or `13/13/2020`). However, raw array order is sorted by **filing ID**, not by **filing date**, causing **2 date inversions**:

1. **Index 10 (`S1130`, `2020-12-02`) and Index 11 (`S1131`, `2020-12-02`)** appear *after* Index 9 (`S1129`, `2021-01-12`) — **`-41` days** out of order.
2. **Index 14 (`S1190`, `2019-06-30`)** appears *after* Index 13 (`S1171`, `2022-12-15`) — **`-1,264` days** out of order (and `204` days *before* `S1102`, its matching `Loan registered` filing on `2020-01-20`).

When sorted strictly by parsed `filed` date (tie-broken by original array index / ID), the timeline places `S1190` between `S1077` (`2019-02-15`) and `S1081` (`2019-10-29`), and places `S1130`/`S1131` between `S1102` (`2020-01-20`) and `S1129` (`2021-01-12`).

---

## 2. Detailed Forensic Findings

Every issue below uses the required 8-part forensic reporting structure.

---

### Finding 1 — Duplicate Filing ID with Alternate Date Format

- **Issue category:** Resolved duplicate or revision issue (`S1081`) / Resolved normalization issue (`29/10/2019`)
- **Exact affected filing IDs:** `S1081` (raw array indices `6` and `7`)
- **Original evidence:**
  - Index `6`: `{"id": "S1081", "form": "Accounts", "filed": "29/10/2019", "financial_year": "2018-19", "unit": "lakhs", "revenue": 214.7, "profit": 18.2}`
  - Index `7`: `{"id": "S1081", "form": "Accounts", "filed": "2019-10-29", "financial_year": "2018-19", "unit": "lakhs", "revenue": 214.7, "profit": 18.2}`
- **Why it matters:** Counting both rows inflates total filing count (`19` vs `18` unique IDs), double-counts FY 2018-19 revenue/profit in any naive aggregation (`₹4.294 Cr` instead of `₹2.147 Cr`), and causes duplicate chart points or timeline entries.
- **Deterministically correctable?** **Yes.** Once `"29/10/2019"` is parsed as `DD/MM/YYYY` → `"2019-10-29"`, every single field (`id`, `form`, `filed`, `financial_year`, `unit`, `revenue`, `profit`) is identical. There is **no** economic conflict.
- **Proposed handling strategy:** Parse non-ISO `DD/MM/YYYY` unambiguously (note: day `29` > `12`, so it cannot be `MM/DD/YYYY`), normalize to ISO `2019-10-29`, collapse exact duplicates by `id` + canonical payload, retain `rawDateFormats: ["29/10/2019", "2019-10-29"]` and `duplicateCount: 2` in audit metadata, and keep the original ISO record as primary while recording the deduplication transparently. (In the general parser for arbitrary inputs, if two records share an `id` *and* have **conflicting** fields, flag as an unresolved conflict rather than silently dropping one.)
- **What must remain uncertain:** Why the upstream export emitted the same filing twice with two date formats (e.g., dual-source merge or re-ingestion).
- **How to communicate to the user:** Show a subtle info badge on FY 2018-19 and in the Data Quality panel: *"1 duplicate filing collapsed (`S1081` appeared twice with identical figures, once as `29/10/2019` and once as `2019-10-29`). Counted once in charts and totals."*

---

### Finding 2 — Mixed Monetary Units Across `Accounts` Filings

- **Issue category:** Resolved normalization issue (`unit` heterogeneity: `rupees`, `lakhs`, `crores`)
- **Exact affected filing IDs:**
  - `S1014` (`FY 2016-17`): `unit: "rupees"`
  - `S1042`, `S1081`, `S1129`, `S1166`, `S1171`, `S1239`, `S1266`: `unit: "lakhs"`
  - `S1204` (`FY 2022-23`): `unit: "crores"`
- **Original evidence:** Revenue values appear as `1840000` (`rupees`), `96.4` (`lakhs`), `6.38` (`crores`), and `1124.6` (`lakhs`). Other forms use explicit `_inr` keys (`capital_inr`, `raised_inr`, `amount_inr`) with integer rupees.
- **Why it matters:** Plotting raw `revenue` or `profit` directly without converting to INR produces completely meaningless charts (FY 2016-17 would dwarf FY 2024-25 by over `1,600×`).
- **Deterministically correctable?** **Yes** for the arithmetic conversion of any filing with a valid declared `unit` (`rupees` × `1`, `lakhs` × `100,000`, `crores` × `10,000,000`). **No** for verifying whether the *label itself* was mistyped in `S1239` (see Finding 3).
- **Proposed handling strategy:** Use integer/decimal-safe arithmetic (avoid binary float drift) to convert all declared monetary values into canonical INR (`revenueInr`, `profitInr`), while preserving `originalUnit`, `originalRevenue`, and `originalProfit` for audit inspection and tooltips. Reject or quarantine unknown/missing units in arbitrary inputs rather than guessing.
- **What must remain uncertain:** None for unit conversion arithmetic; see Finding 3 for unit-label reliability.
- **How to communicate to the user:** State clearly at the top of the Financials section: *"All amounts converted to INR (displayed in Lakhs/Crores using Indian numbering) from mixed source units (rupees, lakhs, crores)."* Show the original reported unit on row hover/expand.

---

### Finding 3 — Suspected 100× Unit-Label Anomaly in FY 2023-24 (`S1239`)

- **Issue category:** Unresolved financial anomaly (probable unit-label discrepancy)
- **Exact affected filing IDs:** `S1239` (`FY 2023-24`, filed `2024-10-30`)
- **Original evidence:**
  - Prior year `S1204` (`FY 2022-23`): `unit: "crores"`, `revenue: 6.38` (**₹6,38,00,000**), `profit: 0.54` (**₹54,00,000**), margin **`8.46%`**
  - Affected year `S1239` (`FY 2023-24`): `unit: "lakhs"`, `revenue: 8.91` (**₹8,91,000**), `profit: 0.77` (**₹77,000**), margin **`8.64%`**
  - Next year `S1266` (`FY 2024-25`): `unit: "lakhs"`, `revenue: 1124.6` (**₹11,24,60,000**), `profit: 102.3` (**₹1,02,30,000**), margin **`9.10%`**
- **Why it matters:** Using the declared unit `"lakhs"` produces a **-98.60%** revenue collapse in FY 2023-24 followed by a **+12,521.77% (126.22×)** rebound in FY 2024-25. Yet the profit margin (`8.64%`) sits smoothly between FY 2022-23 (`8.46%`) and FY 2024-25 (`9.10%`), and if the figures were in **crores** instead of **lakhs** (`₹8.91 Cr` revenue, `₹77 L` profit), the trajectory would be **+39.66%** then **+26.22%** YoY.
- **Deterministically correctable?** **No.** We cannot prove from this JSON alone whether the filing had a mislabeled `unit` field (`"lakhs"` instead of `"crores"`) or an extraordinary genuine contraction. Silently changing `"lakhs"` to `"crores"` would fabricate authoritative financial figures.
- **Proposed handling strategy:**
  1. Keep the **canonical reported INR series** strictly faithful to the declared unit: `₹8,91,000` revenue, `₹77,000` profit (`8.64%` margin).
  2. Flag `S1239` with a **High-Severity Data Quality Warning** across the chart, table, and narrative.
  3. Visually differentiate the anomalous point on the chart (hollow/warning marker, dashed connectors on adjacent segments or clear callout) so readers don't misread it as a confirmed crash.
  4. Optional **read-only explanatory comparison** inside expandable Data Quality details showing what `8.91` / `0.77` would represent in crores (`₹8.91 Cr` / `₹77 L`) — strictly marked as an *unverified hypothesis*. No toggle modifies canonical metrics, charts, summaries, or growth calculations.
- **What must remain uncertain:** Whether FY 2023-24 revenue was truly `₹8.91 lakh` or `₹8.91 crore` due to a unit-label error. Only checking the underlying signed PDF/XBRL filing can resolve this.
- **How to communicate to the user:** Plain-language warning: *"Possible unit error in FY 2023-24 (`S1239`): Filed as `8.91 lakhs` (`₹8.91 L`) right after `6.38 crores` in FY 2022-23 and before `1,124.6 lakhs` (`₹11.25 Cr`) in FY 2024-25. We display the officially declared value (`₹8.91 L`) and do not silently alter it, but flag it because a `lakhs` vs `crores` typo (100×) would explain the abrupt dip."*

---

### Finding 4 — Missing Financial Accounts for FY 2020-21

- **Issue category:** Data coverage gap (missing financial accounts)
- **Exact affected filing IDs:** None present for FY 2020-21 `Accounts` (gap between `S1129` for FY 2019-20 and `S1166`/`S1171` for FY 2021-22)
- **Original evidence:** Present `Accounts` financial years are `2016-17`, `2017-18`, `2018-19`, `2019-20`, `2021-22`, `2022-23`, `2023-24`, `2024-25`. `2020-21` is completely absent (no `Accounts` and no `Annual return`). Note that corporate events *did* occur during FY 2020-21: `S1130` (`Director left`, `2020-12-02`) and `S1131` (`Director joined`, `2020-12-02`), and `S1129` (`FY 2019-20 Accounts`) was filed on `2021-01-12`.
- **Why it matters:** Plotting a continuous line across FY 2019-20 → FY 2021-22 hides a missing year, and treating missing accounts as `₹0` would falsely show a total business shutdown. Computing a "YoY" change from FY 2019-20 to FY 2021-22 would actually be a **2-year change** (`+108.22%`), not a 1-year growth rate.
- **Deterministically correctable?** **No.** Missing data cannot be interpolated or assumed zero.
- **Proposed handling strategy:** Explicitly insert an empty `2020-21` slot (`status: "missing"`, `revenueInr: null`, `profitInr: null`, `marginPct: null`). Break line charts across the gap (or render a shaded "No filing in dataset" band). Mark FY 2021-22 standard 1-year YoY growth as `N/A (FY 2020-21 missing)`. Separately, if referencing FY 2019-20 → FY 2021-22, label it explicitly as a **2-year span**.
- **What must remain uncertain:** Why FY 2020-21 accounts are missing — whether omitted from this data extract, delayed, exempt, or not filed. **Must not** claim legal non-compliance or zero revenue.
- **How to communicate to the user:** *"No accounts record for FY 2020-21 in this dataset. A missing record does not mean zero revenue or prove non-compliance; it simply means the filing is not present in the source file."*

---

### Finding 5 — Missing Annual Returns for Six Financial Years

- **Issue category:** Data coverage gap (`Annual return` coverage)
- **Exact affected filing IDs:** Present only for `FY 2016-17` (`S1015`), `FY 2017-18` (`S1043`), `FY 2022-23` (`S1205`). Absent for `FY 2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25`.
- **Original evidence:** Only 3 `Annual return` records exist across 9 operating financial years (`2016-17` through `2024-25`). Shareholder counts jump from `2` (`FY 2017-18`) to `5` (`FY 2022-23`).
- **Why it matters:** Prevents tracking year-by-year shareholder count changes and prevents attributing the `+3` net shareholder increase strictly to the Feb 2019 share allotment (`S1077`). Also risks readers mistakenly assuming statutory non-compliance if framed carelessly.
- **Deterministically correctable?** **No.**
- **Proposed handling strategy:** Report shareholder counts *only* for the 3 years where `Annual return` records exist (`FY 2016-17: 2`, `FY 2017-18: 2`, `FY 2022-23: 5`). Do not forward-fill or accuse the company of missed filings.
- **What must remain uncertain:** Shareholder counts in FY 2018-19 through FY 2021-22 and FY 2023-24 through FY 2024-25; whether the missing returns are absent from the extract or unfiled.
- **How to communicate to the user:** *"Annual returns appear in this dataset for FY 2016-17, FY 2017-18, and FY 2022-23 only. Shareholder counts for other years are not available here."*

---

### Finding 6 — Revised Financial Accounts Superseding Original Filing (FY 2021-22)

- **Issue category:** Resolved duplicate or revision issue (`S1166` superseded by `S1171`)
- **Exact affected filing IDs:** `S1166` (original, filed `2022-10-27`) and `S1171` (revised, filed `2022-12-15`, `note: "Revised"`)
- **Original evidence:**
  - `S1166`: `FY 2021-22`, `unit: "lakhs"`, `revenue: 402.9` (**₹4,02,90,000**), `profit: 31.5` (**₹31,50,000**), margin **`7.82%`**
  - `S1171`: `FY 2021-22`, `unit: "lakhs"`, `revenue: 412.9` (**₹4,12,90,000**), `profit: 29.8` (**₹29,80,000**), margin **`7.22%`**, `note: "Revised"`
  - **Revision delta (`S1171 - S1166`):** Revenue **`+₹10,00,000` (`+2.48%`)**, Profit **`-₹1,70,000` (`-5.40%`)**, Margin **`-0.60 percentage points`**
- **Why it matters:** Both records represent the same financial year (`2021-22`). Summing them double-counts the year (`₹8.158 Cr`). Picking the original (`S1166`) instead of the later revised filing (`S1171`) presents outdated figures.
- **Deterministically correctable?** **Yes.** `S1171` is explicitly marked `note: "Revised"` and filed `49` days *after* `S1166` (`2022-12-15` vs `2022-10-27`).
- **Proposed handling strategy:** Use `S1171` as the canonical FY 2021-22 figure in charts, headline metrics, and YoY calculations. Retain `S1166` in the filing ledger marked **"Superseded by `S1171`"** with an expandable before/after diff showing the exact deltas.
- **What must remain uncertain:** The business or accounting reason behind the revision (not stated in the JSON — do not invent reasons like "audit adjustment" or "revenue recognition error").
- **How to communicate to the user:** Show a clean *"Revised"* chip on FY 2021-22: *"Using revised accounts `S1171` (filed 15 Dec 2022). Original `S1166` (filed 27 Oct 2022) reported ₹4.03 Cr revenue and ₹31.5 L profit (+₹10.0 L revenue / -₹1.7 L profit revision). Reason for revision is not stated in the source."*

---

### Finding 7 — Contradictory Loan Registration and Repayment Chronology

- **Issue category:** Unresolved chronology contradiction (repayment dated prior to registration)
- **Exact affected filing IDs:** `S1102` (`Loan registered`, filed `2020-01-20`) and `S1190` (`Loan repaid`, filed `2019-06-30`)
- **Original evidence:**
  - `S1102`: `id: "S1102"`, `form: "Loan registered"`, `filed: "2020-01-20"`, `financial_year: null`, `lender: "Sample Bank"`, `amount_inr: 12000000`
  - `S1190`: `id: "S1190"`, `form: "Loan repaid"`, `filed: "2019-06-30"`, `financial_year: null`, `lender: "Sample Bank"`, `amount_inr: 12000000`
  - **Date discrepancy:** `S1190` is dated **`204` days earlier** than `S1102` (Jul 31 + Aug 31 + Sep 30 + Oct 31 + Nov 30 + Dec 31 + Jan 20 = 204). *(Corrected from an earlier Phase 1 mental-arithmetic typo of 203 days; verified against `date(2020, 1, 20) - date(2019, 6, 30) = 204`.)*
  - **Scope note:** We do **not** infer chronological information or batch-entry errors from filing IDs (`S1190` having a higher ID than `S1102` does not establish when it was actually submitted or whether a date-entry error occurred).
- **Why it matters:** Stating *"The ₹1.20 Cr loan is repaid"* or *"The ₹1.20 Cr loan is still outstanding"* would assert a conclusion that directly contradicts or ignores the source records.
- **Deterministically correctable?** **No.** The true relationship and actual dates cannot be verified from this JSON.
- **Proposed handling strategy:** Place `S1102` and `S1190` side-by-side in a dedicated **Loans / Charges** summary card with status explicitly labeled **`"Status unresolved (conflicting dates)"`**. Do not silently change `2019-06-30` to `2023-06-30` or pair them as a confirmed settled loan. In the raw chronological timeline, place each record at its reported `filed` date *with* a visible warning marker cross-referencing the other ID.
- **What must remain uncertain:** Whether (a) `S1190` contains a wrong year/date, (b) `S1102` was registered/recorded late relative to the underlying loan, or (c) `S1102` and `S1190` refer to two separate ₹1.20 Cr loans with the same lender.
- **How to communicate to the user:** *"Conflicting loan dates: A ₹1.20 Cr loan from Sample Bank is recorded as registered on 20 Jan 2020 (`S1102`), while a ₹1.20 Cr repayment to Sample Bank is dated 30 Jun 2019 (`S1190`) — 204 days earlier. Because the source records contradict each other, we do not classify the loan as outstanding or repaid."*

---

### Finding 8 — Raw Array Ordering Is Not Chronological by Filing Date

- **Issue category:** Resolved normalization issue (raw array not sorted by filing date)
- **Exact affected filing IDs:** `S1129` / `S1130` / `S1131` and `S1171` / `S1190`
- **Original evidence:**
  - `S1129` (`2021-01-12`) appears before `S1130` (`2020-12-02`) and `S1131` (`2020-12-02`).
  - `S1171` (`2022-12-15`) appears before `S1190` (`2019-06-30`).
- **Why it matters:** Displaying records in raw array order produces a misleading timeline where events jump backwards in time.
- **Deterministically correctable?** **Yes** for sorting by parsed `filed` date (with deterministic tie-breaking by `id` and original index). The semantic contradiction of `S1190` remains unresolved (Finding 7).
- **Proposed handling strategy:** Always sort timeline views by parsed ISO `filed` date, and group financial views strictly by `financial_year` (never by `filed` year).
- **What must remain uncertain:** Why the filing ID sequence diverges from `filed` dates (late filing vs backdated entry vs batch assignment).
- **How to communicate to the user:** Briefly note in the Audit Trail: *"Filings are sorted chronologically by filing date (raw file was ordered by filing ID)."*

---

### Finding 9 — Legitimate `null` Values in `financial_year` (vs Missing Data)

- **Issue category:** Informational business observation (legitimate structural `null` — not a data error)
- **Exact affected filing IDs:** `S1001` (`Incorporation`), `S1077` (`Share allotment`), `S1102` (`Loan registered`), `S1130` (`Director left`), `S1131` (`Director joined`), `S1190` (`Loan repaid`) — `6` of `19` records.
- **Original evidence:** Every event-based filing has `"financial_year": null`, whereas every periodic statutory filing (`Accounts` and `Annual return`, `13` of `19` records) has a non-null `YYYY-YY` string.
- **Why it matters:** Naive validators might flag these 6 `null` values as "missing required data" or drop the records, hiding incorporation, equity funding, loan, and director events. Conversely, an empty/missing `financial_year` on an `Accounts` or `Annual return` filing *would* be a real data defect.
- **Deterministically correctable?** **Not a defect** — legitimate schema design.
- **Proposed handling strategy:** Classify `null` `financial_year` as `"Not applicable (event-based filing)"`. Map event-based records into their corresponding Indian financial year bucket (`Apr 1 – Mar 31`) **only** for year-by-year narrative grouping, explicitly distinguishing `eventFiledFY` from the record's `financial_year: null`.
- **What must remain uncertain:** For `S1190`, which year the repayment actually belonged to (since its date conflicts with `S1102`).
- **How to communicate to the user:** Never show `"null"` or `"Missing FY"` badges on event-based filings; show `"Event filing · filed <date>"`.

---

### Finding 10 — Financial Year vs Filing Date Separation & Later Filing of FY 2019-20 (`S1129`)

- **Issue category:** Informational business observation (`financial_year` vs `filed` date separation & filing interval outlier)
- **Exact affected filing IDs:** All `10` `Accounts` records; notable lag outlier on `S1129` (`FY 2019-20`, filed `2021-01-12`)
- **Original evidence:**
  - Every other original `Accounts` filing was filed **210–213 days** after FY end (`March 31`):
    - `S1014` (FY 2016-17): `2017-10-28` (`211` days)
    - `S1042` (FY 2017-18): `2018-10-30` (`213` days)
    - `S1081` (FY 2018-19): `2019-10-29` (`212` days)
    - `S1166` (FY 2021-22 orig): `2022-10-27` (`210` days)
    - `S1204` (FY 2022-23): `2023-10-29` (`212` days)
    - `S1239` (FY 2023-24): `2024-10-30` (`213` days)
    - `S1266` (FY 2024-25): `2025-10-30` (`213` days)
  - Outliers:
    - `S1129` (FY 2019-20): `2021-01-12` (**`287` days** — ~74–77 days later than the typical late-October pattern, crossing into calendar year 2021)
    - `S1171` (FY 2021-22 revised): `2022-12-15` (`259` days — expected because it is a revision)
- **Why it matters:** Bucketing `Accounts` by `filed` calendar year instead of `financial_year` shifts every fiscal period forward by ~7–10 months and would falsely place FY 2019-20 in `2021`.
- **Deterministically correctable?** **Yes** — always index financial metrics by `financial_year` and display `filed` date as secondary metadata.
- **Proposed handling strategy:** Clearly label every chart/table axis as Indian Financial Year (`FY 20XX-YY`, April–March). Mention the `287`-day lag on `S1129` neutrally as an observation without asserting legal default or assuming a specific cause (e.g., do not claim "COVID extension" as fact unless labeled as general context).
- **What must remain uncertain:** Why `S1129` was filed on `2021-01-12` instead of late October 2020.
- **How to communicate to the user:** Show `"FY 2019-20"` as the heading and `"Filed 12 Jan 2021 (unusually long filing interval of 287 days compared with other supplied accounts)"` as a neutral note. Do not describe it as legally late or non-compliant.

---

### Finding 11 — Partial First Operating Year (`FY 2016-17`) Affecting Growth Interpretation

- **Issue category:** Informational business observation (partial first operating year)
- **Exact affected filing IDs:** `S1001` (incorporated `2016-07-11`), `S1014` (`FY 2016-17`), `S1042` (`FY 2017-18`)
- **Original evidence:** Company was incorporated on `11 July 2016`, leaving `264` days (~8.7 months) until `31 March 2017` (`FY 2016-17`). Reported revenue jumped from `₹18.40 L` (`FY 2016-17`) to `₹96.40 L` (`FY 2017-18`, **`+423.91%`**).
- **Why it matters:** Comparing a partial startup year against the first full 12-month operating year dramatically exaggerates YoY growth if unannotated.
- **Deterministically correctable?** **No** (do not annualize official reported figures).
- **Proposed handling strategy:** Keep reported INR figures untouched; add a concise footnote/badge on FY 2016-17 noting *"Partial year from incorporation (11 Jul 2016 – 31 Mar 2017, ~8.7 months)."*
- **What must remain uncertain:** Exact date commercial operations or billing began after incorporation.
- **How to communicate to the user:** Display the partial-year caveat alongside the `+423.9%` growth figure so business owners understand the base effect.

---

### Finding 12 — Unusual Revenue & Profit Swings (Two Distinct Drivers)

- **Issue category:** Informational business observation (operational swings; negative profits and revenue declines are legitimate business outcomes, not inherently data errors)
- **Exact affected filing IDs:**
  - `S1014` → `S1042` (`FY 2016-17` to `FY 2017-18`): Revenue **`+423.91%`**, Profit flipped **`-₹3.10 L` → `+₹4.10 L`**
  - `S1042` → `S1081` (`FY 2017-18` to `FY 2018-19`): Revenue **`+122.72%`**, Profit **`+343.90%`** (`₹4.10 L` → `₹18.20 L`)
  - `S1081` → `S1129` (`FY 2018-19` to `FY 2019-20`): Revenue **`-7.64%`** (`₹2.147 Cr` → `₹1.983 Cr`), Profit swung sharply from **`+₹18.20 L` (`+8.48%`)** to **`-₹22.60 L` (`-11.40%`)** — a **`-₹40.80 L`** profit swing despite only a modest revenue dip
  - `S1204` → `S1239` → `S1266` (`FY 2022-23` → `2023-24` → `2024-25`): **`-98.60%`** then **`+12,521.77%`** (covered in Finding 3 — suspected unit-label mismatch)
- **Original evidence:** As shown in Section 1.4 and verified in `docs/EXPECTED_RESULTS.md`.
- **Why it matters:** A business owner needs to see *both* the real profitability turnaround/volatility and the likely data error — without invented explanations.
- **Deterministically correctable?** **No.**
- **Proposed handling strategy:** Report exact computed deltas faithfully. Do **not** invent operational causes (e.g., do not claim "COVID-19 lockdown", "raw material spike", "new factory", or "bad debt write-off") for FY 2019-20's loss. Clearly separate FY 2019-20 (no unit anomaly detected; genuine-looking reported loss) from FY 2023-24 (flagged unit anomaly).
- **What must remain uncertain:** Underlying operational causes of revenue growth, the FY 2019-20 loss, and the FY 2023-24 drop.
- **How to communicate to the user:** State the facts concisely: *"In FY 2019-20, revenue dipped 7.6% while profit swung from ₹18.2 L profit to a ₹22.6 L loss (reason not disclosed in filings)."*

---

### Finding 13 — Incomplete Context on Share Allotment (`S1077`) & Director Roles

- **Issue category:** Source metadata limitation (incomplete entity/transaction metadata)
- **Exact affected filing IDs:** `S1077` (`Share allotment`, `2019-02-15`), `S1001` (`Incorporation`, `2016-07-11`), `S1130` (`Director left`, `2020-12-02`), `S1131` (`Director joined`, `2020-12-02`)
- **Original evidence:**
  - `S1077`: `shares: 15000`, `raised_inr: 4500000` (implied issue price = **`₹300/share`**). Missing: investor/allottee names, number of allottees, face value vs securities premium split, and updated total paid-up capital.
  - Directors: Incorporated with `Meera Joshi` and `Arvind Rao` (`S1001`). On `2020-12-02`, `Arvind Rao` left (`S1130`) and `Farah Khan` joined (`S1131`). Current inferred board from this dataset = `Meera Joshi` (since `2016-07-11`) and `Farah Khan` (since `2020-12-02`). Missing: DINs, designations (MD/WTD/Nominee), shareholding stakes, and whether any later director changes occurred outside this extract.
- **Why it matters:** Summing `capital_inr` (`₹1,00,000`) + `raised_inr` (`₹45,00,000`) = `₹46,00,000` gives *total capital/equity raised reported*, **not** necessarily paid-up share capital (in Indian practice, shares issued at ₹300 often have a ₹10 face value and ₹290 securities premium). Also, we cannot prove the 3 new shareholders in `S1205` (`FY 2022-23`) all came from `S1077`.
- **Deterministically correctable?** **No.**
- **Proposed handling strategy:** Report `₹1,00,000` initial capital (`S1001`) and `₹45,00,000` raised (`15,000` shares, implied `₹300/share`) (`S1077`) separately. Report directors clearly as *"Based on filings in this dataset"*.
- **What must remain uncertain:** Face value vs premium split, investor identities, whether `Arvind Rao` retained shares after leaving the board, and whether director/shareholder changes occurred after the latest filing.
- **How to communicate to the user:** Label the equity card *"Equity raised (face value vs premium not specified)"* and the board list *"Directors per available filings"*.
