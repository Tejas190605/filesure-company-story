# Accessibility Audit Report — Phase 4

**Standard evaluated:** WCAG 2.0 / 2.1 A & AA tags via `axe-core` + targeted manual keyboard verification.  
**Important caveat:** Passing `axe-core` does **not** by itself guarantee full WCAG 2.2 AA conformance. Manual screen-reader testing (NVDA / VoiceOver) was not performed in this environment.

---

## 1. Automated `axe-core` Results

### Before fix
- `desktop_default`, `desktop_dq_expanded`, `upload_modal`, `upload_invalid_alert`: **`color-contrast` (serious)** on `26` nodes (`--color-ink-subtle: #64748b` on `--color-surface-subtle: #f1f5f9`).
- `mobile_default`: **`color-contrast` (serious)** on `12` nodes.
- `empty_state`: `0` violations.

### Fix applied (`src/index.css`)
- `--color-ink-subtle`: `#64748b` → `#475569` (≥ `6.7:1` on `#f1f5f9`, ≥ `7.6:1` on `#ffffff`).
- `--color-ink-muted`: `#475569` → `#334155`.

### After fix (final production build)

| State | Violations | Passed Rules |
| --- | ---: | ---: |
| `desktop_default` (1440×900) | **`0`** | `34` |
| `desktop_dq_expanded` | **`0`** | `34` |
| `upload_modal` | **`0`** | `34` |
| `upload_invalid_alert` | **`0`** | `34` |
| `empty_state` | **`0`** | `18` |
| `mobile_default` (390×844) | **`0`** | `35` |

---

## 2. Keyboard & Dialog Verification

- Logical tab order across header nav, `Load JSON`, summary links, chart tabs, expandable table/timeline/data-quality disclosures, ledger search/filters/pagination.
- Visible `:focus-visible` teal outline (`2px solid #0f766e`).
- `DatasetUpload` modal moves focus to Close button on open, closes on `Escape`, and restores focus to `Load JSON` on close (verified in Playwright: `modal_escape_closed: true`, `modal_focus_restored: true`).
- Error messages announce via `role="alert"`.
- Zero duplicate element IDs detected (`duplicate_ids: []`).
- Respects `prefers-reduced-motion: reduce`.

---

## 3. Lighthouse Accessibility Score
- Desktop: **`100`**
- Mobile: **`100`**
