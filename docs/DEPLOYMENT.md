# Deployment Documentation

- **Hosting provider:** Vercel (free tier)
- **Vercel project:** `tejas-projects-cd7ea585/filesure-company-story`
- **Production URL:** https://filesure-company-story-smoky.vercel.app/
- **Build configuration:**
  - Framework preset: `Vite`
  - Install command: `npm ci`
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variables / backend / database: **None required**

## Live Verification Results (2026-12-23)

- **Unauthenticated HTTP check:** `HTTP 200` (publicly accessible, no login redirect).
- **Live Playwright E2E + `axe-core` (`QA_URL=https://filesure-company-story-smoky.vercel.app/ python tests/e2e/qa_suite.py`):**
  - `17/17` interactive and security checks passed
  - `7/7` viewports (`320`–`1920`) zero horizontal overflow
  - `0` `axe-core` violations across all 6 tested states
  - `0` console errors, `0` page errors, `0` failed requests, `0` duplicate IDs
  - `1,000`-record live UI upload & pagination: `197.2 ms`
- **Live Mobile Lighthouse (`docs/lighthouse/live-mobile.json`):**
  - Performance **`87`**, Accessibility **`100`**, Best Practices **`96`**, SEO **`100`**
  - LCP `1.9 s`, CLS `0.107`, TBT `310 ms`, Speed Index `2.9 s`

## Redeployment Instructions

- Via CLI: `vercel --prod`
- Recommended after authenticating GitHub (`gh auth refresh -h github.com`): push to `https://github.com/Tejas190605/filesure-company-story` and connect the repository in Vercel Project Settings for automatic deployments on push.
- Note: Vercel CLI also flagged `"deploymentProtection": ["vercel_authentication"]` on preview URLs (`*.vercel.app` deployment-specific URLs); the production alias (`https://filesure-company-story-smoky.vercel.app/`) returned `HTTP 200` unauthenticated. Confirm in **Vercel Dashboard → Settings → Deployment Protection** that production remains public.
