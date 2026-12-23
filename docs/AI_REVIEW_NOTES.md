# AI-Assisted Development Review Notes

Per assignment policy, all AI-assisted mistakes encountered during development are recorded here honestly without fabrication.

## Phase 1 — Investigation
- **Mistake:** Inline `python -c` command failed on PowerShell 5.1 due to stripped quotes inside `r"C:\..."`.
  - **Fix:** Moved the script to a scratch `.py` file and executed it cleanly, verifying every figure with `Decimal` arithmetic.
- **Mistake:** Scratch Python script raised `TypeError: unsupported operand type(s) for /: 'decimal.Decimal' and 'float'` when dividing by `1e5`.
  - **Fix:** Wrapped literals as `Decimal('1e5')` and re-ran cleanly.
- **Review feedback incorporated:** Refined 7-class finding taxonomy, removed filing-ID chronology inference on `S1190`, removed legal-lateness wording on `S1129`, and removed the interactive currency-correction toggle proposal.

## Phase 2 — Data-Processing Engine
- **Genuine TypeScript narrowing error (`src/lib/deduplication.ts`):**
  - `tsc --noEmit` reported `TS2339` on `AnnualReturnFiling | UnknownFiling`, `IncorporationFiling | UnknownFiling`, etc., inside `switch (record.form)` because `UnknownFiling` typed `form` as `string`.
  - **Fix:** Added `if (!record.isKnownForm)` guard before the `switch`, which also made the `default:` branch exhaustive (subsequently removed after `TS2339` on `never`). Re-ran `typecheck`, `test`, and `build` to confirm exit code `0`.
- **Review feedback incorporated in Phase 3:**
  - Added explicit resolved `CURRENCY_UNITS_NORMALIZED` finding for mixed monetary units (`rupees`, `lakhs`, `crores`).
  - Excluded explicitly revised accounts (`S1171`) from original-account filing interval outlier checks so only `S1129` is flagged.

## Phase 3 — UI & Verification
- **Strict-mode Playwright locator error (`docs/screenshots/_verify.py`):**
  - `get_by_role("tab", name="Profit")` matched both `"Profit"` and `"Profit margin"`.
  - **Fix:** Passed `exact=True` for chart tab locators.
- **Visual layout defect caught by screenshot inspection:**
  - Initial `CompanyHeader.tsx` placed the full Company Identity block inside the `sticky top-0` `<header>`, obscuring ~38% of the mobile viewport on scroll.
  - **Fix:** Moved the identity sub-band outside `<header>` so only the compact top bar and anchor nav remain sticky.
- **Copy polish caught by screenshot inspection:**
  - Malformed JSON alert lacked a period between `JSON.parse`'s error message and `"Your previous dataset remains active."`.
  - **Fix:** Normalized trailing punctuation in `DatasetUpload.tsx`.
- **Browser research limitation:**
  - `https://www.filesure.in/` returned `403 Forbidden` to automated fetch and Chrome remote debugging (`DevToolsActivePort`) was unavailable for the browser subagent. Documented transparently instead of inventing brand hex codes.

## Phase 4 — Independent QA & Adversarial Testing
- **WCAG AA contrast violation caught by `axe-core`:**
  - `--color-ink-subtle` (`#64748b`) on `--color-surface-subtle` (`#f1f5f9`) fell below `4.5:1` across 26 desktop nodes and 12 mobile nodes.
  - **Fix:** Darkened `--color-ink-subtle` to `#475569` and `--color-ink-muted` to `#334155`. Re-audit confirmed `0` violations across all 6 tested states and Lighthouse Accessibility `100`.
- **Upload modal keyboard gap (`DatasetUpload.tsx`):**
  - Modal lacked `Escape` key dismissal, initial focus move, and focus restoration to `"Load JSON"` button.
  - **Fix:** Added `useEffect` focus capture/restore and `Escape` handler; verified via Playwright (`modal_escape_closed: true`, `modal_focus_restored: true`).
- **Unbounded FY range vulnerability (`dates.ts`):**
  - `generateFinancialYearRange` lacked a span cap and `isValidFinancialYear` lacked year bounds.
  - **Fix:** Added `1800–2200` bounds and `MAX_FINANCIAL_YEAR_SPAN = 150`; added regression test in `tests/adversarial.test.ts`.
- **Mobile `FinancialTable` detail parity gap:**
  - Mobile cards lacked the expandable details available on desktop table rows.
  - **Fix:** Added expandable `Details` button revealing declared units, revision diffs, and YoY qualifications on mobile.
- **Initial JS bundle size:**
  - Recharts was eagerly bundled (`869.38 kB` minified / `250.42 kB` gzip).
  - **Fix:** Lazy-loaded `FinancialChart` with `React.lazy` + fixed-height skeleton; initial chunk reduced to `395.00 kB` minified (`113.57 kB` gzip, `-54.6%`).
- **Missing `<meta name="description">`:**
  - Added meta description in `index.html`, raising Lighthouse SEO from `82` to `91`.
