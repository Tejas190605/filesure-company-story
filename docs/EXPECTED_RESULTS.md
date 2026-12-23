# Expected Normalized Results — Tarangini Packaging Private Limited

All monetary values are calculated using exact decimal arithmetic from `data/filings.json` (SHA-256: `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).

> **Strict policy:** Normalized INR values below strictly honor each record's **declared `unit`**. No suspicious number is silently modified.

---

## 1. Headline Summary Metrics (Latest Reported)

| Metric | Value | Source Record |
| --- | --- | --- |
| **Company** | Tarangini Packaging Private Limited | Top-level `company` |
| **Incorporated** | `11 July 2016` (`2016-07-11`) | `S1001` |
| **Total raw records / unique IDs** | `19` raw / `18` unique (`S1081` duplicated once) | All `filings` |
| **Latest reported financial year** | **`FY 2024-25`** (1 Apr 2024 – 31 Mar 2025) | `S1266` |
| **Latest filing date** | **`30 October 2025`** (`2025-10-30`) | `S1266` |
| **Latest reported revenue** | **`₹11,24,60,000`** (`₹11.25 Cr` / `₹1,124.60 L`) | `S1266` (`1124.6 lakhs`) |
| **Latest reported profit** | **`₹1,02,30,000`** (`₹1.02 Cr` / `₹102.30 L`) | `S1266` (`102.3 lakhs`) |
| **Latest reported profit margin** | **`9.10%`** (`102.3 / 1124.6`) | `S1266` |
| **Initial capital reported** | `₹1,00,000` (`₹1.00 L`) | `S1001` |
| **Equity allotment raised** | `₹45,00,000` (`₹45.00 L`, `15,000` shares @ implied `₹300/share`) | `S1077` |
| **Loan status (Sample Bank, ₹1.20 Cr)** | **Unresolved / Contradictory** (`S1190` dated before `S1102`) | `S1102`, `S1190` |
| **Current directors (per dataset)** | **Meera Joshi** (since Jul 2016), **Farah Khan** (since Dec 2020) | `S1001`, `S1130`, `S1131` |
| **Latest reported shareholders** | `5` (as of `FY 2022-23` annual return; later returns absent) | `S1205` |

---

## 2. Canonical Normalized Financial Series (INR, Declared Units)

Rules applied:
1. Convert declared `unit` to INR (`rupees × 1`, `lakhs × 100,000`, `crores × 10,000,000`).
2. Deduplicate `S1081` (identical economic payload after normalizing `29/10/2019` → `2019-10-29`).
3. Use revised filing `S1171` for `FY 2021-22` (supersedes `S1166`).
4. Represent `FY 2020-21` explicitly as **missing** (`null`), never `0`.
5. Index by `financial_year`, never by `filed` date.

| Financial Year | Canonical ID | Filing Date | Declared Unit | Revenue (INR) | Revenue (Display) | Profit (INR) | Profit (Display) | Profit Margin | YoY Revenue Change | YoY Profit Change | Status / Notes |
| --- | --- | --- | --- | ---: | --- | ---: | --- | ---: | --- | --- | --- |
| `2016-17` | `S1014` | `2017-10-28` | `rupees` | `1,840,000` | `₹18.40 L` | `-310,000` | `-₹3.10 L` | `-16.85%` | `N/A` (first FY) | `N/A` (first FY) | Partial year (from `2016-07-11`, 264 days); loss |
| `2017-18` | `S1042` | `2018-10-30` | `lakhs` | `9,640,000` | `₹96.40 L` | `410,000` | `₹4.10 L` | `4.25%` | `+₹78.00 L` (`+423.91%`) | `+₹7.20 L` (loss → profit) | First full year vs partial base year |
| `2018-19` | `S1081` | `2019-10-29` | `lakhs` | `21,470,000` | `₹2.15 Cr` | `1,820,000` | `₹18.20 L` | `8.48%` | `+₹1.18 Cr` (`+122.72%`) | `+₹14.10 L` (`+343.90%`) | Deduplicated (2 rows; `29/10/2019` normalized) |
| `2019-20` | `S1129` | `2021-01-12` | `lakhs` | `19,830,000` | `₹1.98 Cr` | `-2,260,000` | `-₹22.60 L` | `-11.40%` | `-₹16.40 L` (`-7.64%`) | `-₹40.80 L` (profit → loss) | Unusually long filing interval (287 days post-FY end) |
| `2020-21` | `—` | `—` | `—` | `null` | `Missing` | `null` | `Missing` | `null` | `N/A` | `N/A` | **Missing accounts** (not assumed zero) |
| `2021-22` | `S1171` | `2022-12-15` | `lakhs` | `41,290,000` | `₹4.13 Cr` | `2,980,000` | `₹29.80 L` | `7.22%` | `N/A` (prior FY missing) | `N/A` (prior FY missing) | **Revised** (supersedes `S1166`); 2-yr vs FY19-20: `+₹2.15 Cr` (`+108.22%`) |
| `2022-23` | `S1204` | `2023-10-29` | `crores` | `63,800,000` | `₹6.38 Cr` | `5,400,000` | `₹54.00 L` | `8.46%` | `+₹2.25 Cr` (`+54.52%`) | `+₹24.20 L` (`+81.21%`) | Unit switched to `crores` |
| `2023-24` | `S1239` | `2024-10-30` | `lakhs` | `891,000` | `₹8.91 L` | `77,000` | `₹0.77 L` | `8.64%` | `-₹6.29 Cr` (`-98.60%`) | `-₹53.23 L` (`-98.57%`) | **Suspected 100× unit-label mismatch** (`lakhs` vs `crores`) |
| `2024-25` | `S1266` | `2025-10-30` | `lakhs` | `112,460,000` | `₹11.25 Cr` | `10,230,000` | `₹1.02 Cr` | `9.10%` | `+₹11.16 Cr` (`+12,521.77%`) | `+₹1.02 Cr` (`+13,185.71%`) | Latest reported accounts |

---

## 3. FY 2021-22 Revision Reconciliation (`S1166` vs `S1171`)

| Metric | Original (`S1166`, filed `2022-10-27`) | Revised (`S1171`, filed `2022-12-15`) | Revision Delta |
| --- | ---: | ---: | ---: |
| Revenue (INR) | `40,290,000` (`₹4.03 Cr`) | `41,290,000` (`₹4.13 Cr`) | **`+1,000,000` (`+2.48%`)** |
| Profit (INR) | `3,150,000` (`₹31.50 L`) | `2,980,000` (`₹29.80 L`) | **`-170,000` (`-5.40%`)** |
| Profit Margin | `7.82%` | `7.22%` | **`-0.60 pp`** |

---

## 4. Non-Authoritative Sensitivity Check — FY 2023-24 (`S1239`)

> **Important:** The "If `crores`" column below is an **unverified illustrative comparison only**. It must **not** replace the declared canonical figures (`₹8,91,000` / `₹77,000`), and the application will not include any toggle that alters canonical metrics or charts.

| Comparison | Declared Unit (`lakhs`) — Canonical | Hypothesized Unit (`crores`) — Unverified |
| --- | ---: | ---: |
| FY 2023-24 Revenue | `₹8,91,000` (`₹8.91 L`) | `₹8,91,00,000` (`₹8.91 Cr`) |
| FY 2023-24 Profit | `₹77,000` (`₹0.77 L`) | `₹7,70,000` (`₹77.00 L`) |
| Profit Margin (unit-invariant) | `8.64%` | `8.64%` |
| Revenue YoY vs FY 2022-23 (`₹6.38 Cr`) | `-98.60%` (`0.014×`) | `+39.66%` (`1.397×`) |
| Next-Year FY 2024-25 (`₹11.246 Cr`) YoY | `+12,521.77%` (`126.22×`) | `+26.22%` (`1.262×`) |

---

## 5. Cumulative Totals (With Explicit Caveat)

| Scope | Reported Revenue (INR) | Reported Profit (INR) | Aggregate Margin | Reliability Caveat |
| --- | ---: | ---: | ---: | --- |
| All 8 reported FYs (canonical, declared units) | `271,221,000` (`₹27.12 Cr`) | `18,347,000` (`₹1.83 Cr`) | `6.76%` | **Unreliable as a business total** because FY 2020-21 is missing and FY 2023-24 has a suspected 100× unit-label discrepancy |
| 7 reported FYs (excluding anomalous FY 2023-24) | `270,330,000` (`₹27.03 Cr`) | `18,270,000` (`₹1.83 Cr`) | `6.76%` | Still excludes missing FY 2020-21 |

**Recommendation for UI:** Do **not** lead with a cumulative 8-year total as a headline KPI. Lead with **Latest Reported Revenue (`₹11.25 Cr`)**, **Latest Reported Profit (`₹1.02 Cr`)**, **Profit Margin (`9.1%`)**, and **Data Quality Flags**.

---

## 6. Governance, Equity, and Loan Summaries

### 6.1 Directors Timeline (per available filings)

| Event Date | Filing ID | Event | Director | Board After Event (inferred from dataset) |
| --- | --- | --- | --- | --- |
| `2016-07-11` | `S1001` | Incorporation | Meera Joshi, Arvind Rao | Meera Joshi, Arvind Rao (2) |
| `2020-12-02` | `S1130` | Director left | Arvind Rao | Meera Joshi (1) |
| `2020-12-02` | `S1131` | Director joined | Farah Khan | Meera Joshi, Farah Khan (2) |

### 6.2 Shareholders (Annual Returns Only)

| Financial Year | Filing ID | Filing Date | Shareholders |
| --- | --- | --- | ---: |
| `2016-17` | `S1015` | `2017-11-26` | `2` |
| `2017-18` | `S1043` | `2018-11-29` | `2` |
| `2018-19` – `2021-22` | `—` | `—` | *Not in dataset* |
| `2022-23` | `S1205` | `2023-11-28` | `5` |
| `2023-24` – `2024-25` | `—` | `—` | *Not in dataset* |

### 6.3 Equity Capital & Funding

| Date | Filing ID | Event | Amount (INR) | Details / Limitations |
| --- | --- | --- | ---: | --- |
| `2016-07-11` | `S1001` | Incorporation capital | `₹1,00,000` | Initial reported capital |
| `2019-02-15` | `S1077` | Share allotment | `₹45,00,000` | `15,000` shares (implied issue price `₹300/share`); face value vs premium split and allottee names not disclosed |

### 6.4 Loans / Charges

| Date | Filing ID | Event | Lender | Amount (INR) | Status |
| --- | --- | --- | --- | ---: | --- |
| `2019-06-30` | `S1190` | Loan repaid | Sample Bank | `₹1,20,00,000` | **Contradictory / Unresolved** (`203` days before `S1102`) |
| `2020-01-20` | `S1102` | Loan registered | Sample Bank | `₹1,20,00,000` | **Contradictory / Unresolved** |
