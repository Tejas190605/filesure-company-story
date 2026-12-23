# FileSure — A Company's Story

An independent take-home assignment prototype for the **FileSure AI Builder Internship** that transforms raw corporate filing records into a clear, auditable business story a business owner can understand in under a minute.

> **Disclaimer:** This is an independent take-home assignment submission using a fictional sample dataset (`data/filings.json`). It is not an official FileSure product.

**Live demonstration:** [https://filesure-company-story-smoky.vercel.app/](https://filesure-company-story-smoky.vercel.app/)

---

## Screenshots

| Desktop overview (`1440×900`) | Mobile overview (`390×844`) |
| --- | --- |
| ![Desktop overview](docs/screenshots/qa-desktop-1440.png) | ![Mobile overview](docs/screenshots/qa-mobile-390.png) |

---

## What Problem This Solves

Raw corporate filing exports often contain mixed monetary units (`rupees`, `lakhs`, `crores`), inconsistent date formats, duplicate entries, revised filings, missing years, and conflicting event dates. Simply plotting raw rows produces misleading charts and hides real uncertainty.

This application separates **reported facts**, **deterministic normalization**, and **unresolved ambiguities** — serving business owners (60-second clarity), chartered accountants (exact INR & revision lineage), and lawyers (conservative evidence-based wording).

---

## Key Features

- **The Company in 60 Seconds:** Scannable 2×2 editorial brief (*Origins*, *Latest reported*, *Capital & board*, *Key limitations*) with inline clickable source filing IDs.
- **4 Headline KPI Cards:** Latest reported revenue (`₹11.25 Cr`), profit (`₹1.02 Cr`), calculated profit margin (`9.10%`), and share allotment proceeds (`₹45 L`, kept distinct from paid-up capital) with exact INR amounts and clickable filing IDs.
- **Interactive Financial Visualization & Coverage Matrix:** Three separate views (`Revenue`, `Profit`, `Profit margin`) where clicking any bar/dot opens its source filing; genuine missing-data gap for `FY 2020-21`; annotated anomaly for `FY 2023-24`; revised accounts indicator for `FY 2021-22`; compact `FY × Filing type` coverage matrix; complete accessible INR table (desktop + mobile expandable details); and **Export CSV** (formula-injection protected, empty missing cells).
- **Accessible Source Evidence Drawer:** Clicking any filing ID across the summary, KPI cards, charts, coverage matrix, table, timeline, funding/loans, or data-quality panel opens normalized vs raw figures, duplicate/revision lineage, related audit notes, read-only unverified anomaly context, and original JSON (`Escape` close, focus restoration, keyboard-scrollable body).
- **Shareable Print / Save PDF:** Native `window.print()` layout hiding interactive controls (zero heavy PDF libraries).
- **Year-by-Year Story Timeline:** Grouped by Indian financial year (`Apr–Mar`) with separate filing dates, both same-day director changes preserved, and pagination for large inputs.
- **Directors, Shareholders, Funding & Loans:** Directors explicitly labeled *per supplied records*, available annual returns noted honestly, share allotment separated from initial capital, and contradictory loan dates left explicitly **unresolved**.
- **Behind the Numbers (Data Quality Panel):** Expandable audit findings grouped into plain-English categories with exact original JSON evidence.
- **Original Filing Ledger:** Searchable, filterable, sortable, and paginated table preserving duplicate and superseded records with raw JSON inspection.
- **Local Custom JSON Upload:** Validate and load any `.json` file or pasted text completely in the browser (5 MB guard). Malformed uploads preserve the previous valid dataset.

---

## Data-Quality Decisions (`data/filings.json`)

The original source JSON is preserved byte-for-byte (`3,164` bytes, SHA-256 `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).

| Observation | Affected IDs | Classification | Handling |
| --- | --- | --- | --- |
| Duplicate filing with alternate date format | `S1081` | Resolved duplicate / normalization | Normalized `29/10/2019` → `2019-10-29`, collapsed identical rows to 1 canonical record, preserved both raw copies |
| Mixed monetary units | `Accounts` (all) | Resolved normalization | Converted `rupees`, `lakhs`, and `crores` to INR using declared units via decimal-safe scaling |
| Array not sorted by filing date | `S1129`, `S1130`, `S1131`, `S1190` | Resolved normalization | Sorted timeline chronologically by normalized filing date (never inferred from filing IDs) |
| Revised FY 2021-22 accounts | `S1166` → `S1171` | Resolved revision | Selected explicit revised `S1171` (`₹4.13 Cr` / `₹29.8 L`), preserved `S1166` as superseded with exact diff |
| Missing FY 2020-21 accounts | — | Data coverage gap | Displayed as genuine missing gap (`null`, never `0`); broken line on margin chart; no claim of non-compliance |
| Missing annual returns (6 FYs) | — | Data coverage gap | Shareholder counts shown only for the 3 supplied returns (`FY 2016-17`, `2017-18`, `2022-23`) |
| Sharp FY 2023-24 drop & FY 2024-25 rebound | `S1239`, `S1266` | Unresolved financial anomaly | Retained declared `₹8.91 L` / `₹0.77 L` unchanged; flagged possible unit-label mismatch without auto-correcting |
| Loan repayment dated before registration | `S1102`, `S1190` | Unresolved chronology contradiction | Marked **status unresolved**; never declared repaid, outstanding, closed, or summed as total borrowing |
| Legitimate `null` `financial_year` | 6 event filings | Informational observation | Recognized as normal for point-in-time events (incorporation, share allotment, directors, loans) |

Not every observation is classified as a data error: negative profits (`FY 2016-17`, `FY 2019-20`) and revenue declines are legitimate business outcomes.

---

## Architecture & Stack

- **Frontend:** React 19, TypeScript (`strict` mode), Vite 6, Tailwind CSS v4, Recharts, Lucide React
- **Validation:** Zod v4 (`^4.6.7`, patched against `GHSA-mrhx-c7xc-m3w5`)
- **Testing & Quality:** Vitest, ESLint, Python Playwright + `axe-core`, Lighthouse
- **Backend / Database / AI runtime:** None (100% static client-side bundle)

```text
src/
  lib/          # Pure forensic data pipeline (types, dates, currency, validation, dedupe, financials, timeline, anomalies, narrative)
  components/   # Modular responsive editorial UI components
tests/          # Unit, adversarial, source-integrity, and Playwright E2E + axe-core scripts
data/           # Original filings.json (preserved byte-for-byte)
docs/           # Audit, design, QA, accessibility, performance reports, screenshots & Lighthouse JSON
ai-chats/       # Native AI conversation export directory (awaiting manual export)
```

---

## Local Setup & Commands

```bash
npm ci
npm run dev          # Local dev server (http://localhost:5173)
npm run typecheck    # Strict TypeScript checking (tsc --noEmit)
npm run lint         # ESLint across src/ and tests/
npm test             # Vitest unit, adversarial & source-integrity tests
npm run build        # Typecheck + production Vite bundle (dist/)
npm run preview      # Serve production build (http://localhost:4173)
```

### Browser E2E & Accessibility Tests (Optional Python Playwright)

```bash
pip install -r tests/e2e/requirements.txt
playwright install chromium
npm run preview -- --port 4173 --strictPort
python tests/e2e/qa_suite.py
```

Set `QA_URL=https://your-deployment.vercel.app/` to run the same suite against a live deployment.

---

## Verified Results

- **Unit & adversarial tests (`npm test`):** `7` files, **`45` passed, `0` failed**
- **Production browser E2E (`tests/e2e/qa_suite.py`):** **`17/17` passed**, `7/7` viewports (`320`–`1920`) zero overflow, `0` console errors, `0` page errors
- **Source Evidence Drawer (`tests/e2e/verify_drawer.py`):** `drawer_open: true`, `escape_closed: true`, `focus_restored: true`, `0` `axe-core` violations
- **Automated accessibility (`axe-core`):** **`0` violations** across all 6 tested states + open Source Evidence Drawer
- **Lighthouse (production preview):**
  - Desktop: Performance **`99`**, Accessibility **`100`**, Best Practices **`96`**, SEO **`91`**
  - Mobile: Performance **`85`**, Accessibility **`100`**, Best Practices **`96`**, SEO **`91`**
- **Production dependency audit (`npm audit --omit=dev`):** **`0` vulnerabilities** (`vitest` dev-only advisories remain documented in [QA_REPORT.md](docs/QA_REPORT.md))
- **Scale benchmark (`processFilings`):** `10,000` synthetic records processed in **`18.92 ms`**; `1,000` records uploaded & paginated in browser in **`186.7 ms`**

---

## Detailed Documentation

- [docs/DATA_AUDIT.md](docs/DATA_AUDIT.md) — Forensic record-by-record audit
- [docs/EXPECTED_RESULTS.md](docs/EXPECTED_RESULTS.md) — Decimal-verified normalized financial series
- [docs/DATA_ENGINE.md](docs/DATA_ENGINE.md) — Processing rules, anomaly heuristics & edge cases
- [docs/DESIGN_DECISIONS.md](docs/DESIGN_DECISIONS.md) — Editorial design & audience rationale
- [docs/QA_REPORT.md](docs/QA_REPORT.md) — Independent QA, defects fixed & security audit
- [docs/ACCESSIBILITY_REPORT.md](docs/ACCESSIBILITY_REPORT.md) — `axe-core` & keyboard audit
- [docs/PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md) — Bundle split, Lighthouse & scale benchmarks
- [docs/UI_VERIFICATION.md](docs/UI_VERIFICATION.md) — Responsive screenshot verification
- [docs/AI_REVIEW_NOTES.md](docs/AI_REVIEW_NOTES.md) — Genuine AI mistakes & corrections
- [ai-chats/README.md](ai-chats/README.md) — AI conversation export status & instructions

---

## AI-Assisted Development Disclosure & Attribution

AI assistance (Antigravity) was used intentionally across investigation, implementation, testing, and documentation, as encouraged by FileSure. Genuine mistakes encountered and corrected are documented in [docs/AI_REVIEW_NOTES.md](docs/AI_REVIEW_NOTES.md). Unedited conversation history tracking lives in [ai-chats/README.md](ai-chats/README.md).

- Assignment reference: [https://careers.filesure.in/project](https://careers.filesure.in/project)
- Official sample data: [https://careers.filesure.in/public/data/filings.json](https://careers.filesure.in/public/data/filings.json)
