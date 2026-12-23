# Performance Report — Phase 4

## 1. Bundle Size (Before vs After `React.lazy` Code-Splitting)

| Metric | Before (Phase 3) | After (Phase 4) | Change |
| --- | ---: | ---: | --- |
| Initial entry JS (minified) | `869.38 kB` | **`395.00 kB`** | **`-54.6%`** |
| Initial entry JS (gzip) | `250.42 kB` | **`113.57 kB`** | **`-54.7%`** |
| Deferred `FinancialChart` chunk (minified) | *(bundled inline)* | `476.48 kB` | Loaded async |
| Deferred `FinancialChart` chunk (gzip) | *(bundled inline)* | `136.84 kB` | Loaded async |
| CSS (minified / gzip) | `33.30 kB` / `6.60 kB` | `32.21 kB` / `6.42 kB` | `-3.3%` |
| Vite chunk size warning | Present (`> 500 kB`) | **Eliminated** | — |

The company identity, 60-second executive summary, and all 4 KPI cards render immediately without waiting for Recharts.

---

## 2. Lighthouse Results (`docs/lighthouse/desktop.json`, `docs/lighthouse/mobile.json`)

Final run against production preview (`http://localhost:4173/`):

| Profile | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT | Speed Index |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Desktop** | **`99`** | **`100`** | **`96`** | **`91`** | `0.6 s` | `0.015` | `90 ms` | `1.1 s` |
| **Mobile** | **`85`** | **`100`** | **`96`** | **`91`** | `1.5 s` | `0.107` | `440 ms` | `2.6 s` |

---

## 3. Large Dataset Benchmarks (Actual Measured Times)

Data-engine `processFilings()` executed in Node (`v22.23.1`):

| Synthetic Records | Processing Time | Result |
| ---: | ---: | --- |
| `100` | `4.89 ms` | `ok=true` |
| `1,000` | `3.47 ms` | `ok=true` |
| `5,000` | `16.00 ms` | `ok=true` |
| `10,000` | `18.92 ms` | `ok=true` |

Browser end-to-end (`1,000` synthetic records pasted + validated + rendered + paginated in Chromium): **`186.7 ms`**.

**Documented limits:** Client-side upload enforces a `5 MB` file guard; charts cap visible bars/points to the most recent `24` financial years while the filing ledger paginates (`15` rows/page) and timeline paginates (`12` years/page). Unlimited input sizes are not claimed.
