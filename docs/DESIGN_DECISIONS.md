# Design Decisions — FileSure: A Company's Story

## 1. Design Research & Transparency Note

Direct visual inspection of `https://www.filesure.in/` could not be completed during Phase 3:
- Automated HTTP fetch returned `403 Forbidden`.
- Browser subagent could not attach to Chrome (`DevToolsActivePort` not available in this environment).

Accordingly, we **do not** claim to have extracted FileSure's exact CSS colors or layout tokens. The aesthetic is grounded in editorial financial-compliance standards appropriate for Indian chartered accountants, lawyers, and business owners, aligned with FileSure's public positioning (*"Company data, made usable"*). This application is clearly labeled as a fictional take-home prototype, not an official FileSure product.

---

## 2. Visual System: Clean Compliance Editorial

- **Canvas & Surfaces:** Light neutral canvas (`#F8FAFC`) with crisp white cards (`#FFFFFF`) and subtle hairline borders (`#E2E8F0`) — optimal for daytime office reading and printing.
- **Typography:** `Inter` for clean UI/narrative hierarchy, `JetBrains Mono` strictly for source filing IDs (`S1266`) and raw JSON evidence, and `tabular-nums` on every rupee amount, percentage, year, and date for effortless vertical scanning.
- **Accent & Semantic Colors:**
  - Deep ink (`#0F172A`) primary typography.
  - Restrained teal (`#0F766E`) primary accent for structure, interactive controls, and canonical reported bars.
  - Muted crimson (`#B91C1C`) strictly for losses and negative margins (never as a decorative warning).
  - Warm amber (`#B45309`) strictly for unresolved anomalies, chronology conflicts, and missing-data indicators.
  - Color is never the sole indicator: every badge, warning, loss, and gap also includes explicit text labels and icons.

---

## 3. Serving Three Distinct Audiences

| Audience | How the Interface Serves Them |
| --- | --- |
| **Business owners (60-second scan)** | Compact header, plain-English executive summary derived dynamically from `processFilings`, 4 headline KPI cards, and separate Revenue / Profit / Margin chart tabs. |
| **Chartered Accountants** | Exact INR values alongside compact Cr/L formatting, explicit distinction between *raw*, *deduplicated*, *selected*, and *superseded* accounts, inspectable FY 2021-22 revision diffs, and declared unit provenance on every `Accounts` row. |
| **Lawyers & Compliance reviewers** | Strict separation of *Financial Year* vs *Filing Date*, conservative wording (*"status unresolved"*, *"absent from supplied dataset"* — never accusing non-compliance), director list explicitly labeled *per supplied records*, and side-by-side conflicting loan dates. |

---

## 4. Communicating Uncertainty Honestly

- **FY 2020-21 gap:** Rendered as a genuinely empty slot in bar charts, broken line (`connectNulls={false}`) in margin chart, and `"No accounts"` row in tables — never `0`.
- **FY 2023-24 (`S1239`):** Displayed strictly as declared (`₹8.91 L` revenue, `₹0.77 L` profit) with amber warning marker and link to full evidence in *Behind the numbers*. No speculative correction toggle alters canonical metrics or charts.
- **Loan conflict (`S1102` vs `S1190`):** Marked `"Status unresolved"`, showing both dates side-by-side. Never classified as repaid, outstanding, closed, or summed as total borrowing.
- **No fabricated scores:** Zero arbitrary risk ratings, health grades, or confidence percentages.

---

## 5. Responsive Architecture & Refinement

- **Desktop (`1024px–1440px+`):** Single-page centered editorial container (`max-w-6xl`), 4-column KPI grid, side-by-side Governance and Funding cards, full-width charts and tables.
- **Mobile (`320px–768px`):** Single-column flow, horizontally scrollable section anchor nav, card-based replacements for tables (avoiding whole-page horizontal overflow), touch-friendly targets.
- **Visual verification refinement pass:** After inspecting initial screenshots (`mobile-timeline.png`, `mobile-data-quality.png`, `desktop-overview.png`), moved the Company Identity sub-band **outside** the `sticky top-0` `<header>` so scrolling gives full reading height on mobile instead of consuming ~38% of the viewport, tightened above-the-fold spacing so KPI cards appear in the initial 1440×900 desktop viewport, and fixed missing sentence punctuation in the malformed JSON alert.
