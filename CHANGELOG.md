# Changelog

## 1.2.1 — 2026-12-19

- Restored the **Status** filter as a reader choice over already-verified `Election Data` rows: **Verified** shows all rows; **Confirmed only** shows `Confirmed` or `Resolved`. Default is Verified.
- Added URL state `status=verified|confirmed` and a dedicated unit test for the semantics. The browser still does not re-verify rows or filter by `dup_of`/`urgency`.
- Regenerated all 14 screenshots with the Status filter restored.

## 1.2.0 — 2026-12-19

Strict public-tab live loader fix:

- Removed the raw-workbook compatibility loader (`src/data/workbook.ts`) and all code that read, fell back to, or computed from `Incidents`, `External Items`, `Daily Briefs`, or `Cleaned Data`.
- The live loader now requests only the 18 public tabs in `src/data/schema.ts`. Any response whose header matches raw operational headers (`incident_ref`, `description`, `reported_deaths`, `urgency`, `raw note`, etc.) is rejected and treated as missing.
- Every tab header is validated against its schema. Missing required columns or raw headers reject the tab and discard its rows; a console warning includes the tab name, columns received, and columns expected.
- `pub_meta` now gates the page. If it is missing or invalid and no valid cached copy exists, the app shows **Data not available yet** with a Retry button, no charts or numbers, and no Updated time.
- `Updated {time} WAT` is rendered only when `pub_meta.run_finished_lagos` parses successfully; no fetch-time or saved-at fallback is shown.
- Missing non-meta tabs now leave only the affected cards as **Data temporarily unavailable**; the rest of the page keeps working.
- Removed browser-side verification filtering. `Election Data` is treated as already verified-only; the loader does not decide what counts as verified and does not filter by `dup_of` or `urgency`.
- Category charts now use `category_group` as the main label. Detailed categories appear only in accessible tables.
- Added a 37-state no-data map test to ensure state maps always render all state names and zero/assessed values when aggregates are empty.
- Bumped the cache to `egri-dashboard-cache-v3`; legacy v1/v2 caches are cleared automatically. A load is written only when `pub_meta` is valid and `pub_meta.status` is `OK`; a failed refresh can fall back to the last valid cache.
- Rebuilt `live-check` to validate only the 18 public tabs and reject raw headers. The current public sheet reports **0 of 18 tabs valid**, so live mode correctly shows **Data not available yet**.
- Added unit coverage for raw-header rejection on every public tab, the `pub_meta` gate, cache rules, legacy-cache clearing, cached refresh fallback, and no-data maps. Added Playwright coverage for the current public sheet showing the gate and requesting only public tab names.
- Regenerated all 14 screenshots after the filter and category-label changes and updated `README.md`.

## 1.0.0 — 2026-12-19

Initial public build. Improvements beyond the brief:

- Added explicit `aria-label`s to every filter select and custom-date input, so screen readers announce clean names such as “Period” rather than the label plus every option.
- Added a `npm run live-check` diagnostic that runs the real gviz adapter against the live sheet and reports per-tab schema mismatches, keeping live mode strict while making the current sheet gap easy to verify.
- Made the “Since 1 Jul” scope through the sheet's as-of date (future-dated sample/sheet rows are excluded) while keeping period windows inclusive.
- Last-good caching now merges per tab: a successful refresh replaces its own cached rows and preserves prior rows for any tab that failed, with a non-blocking notice instead of blanking the page. When no cache exists and the live sheet schema is mismatched, the full-page gate stays in place (covered by an e2e test) so no empty or unverified figures appear.
- Added reproducible `npm run assets` generation for the placeholder roundel, favicon, `CNAME` and 1200×630 Open Graph image.
- Added reduced-motion handling for ECharts and CSS, keyboard skip link, map state-select alternatives, table toggles for every chart, proper `<caption>`/headers for accessible data tables, and safe `noopener noreferrer` external links.
- Added deterministic synthetic fixtures, Vitest coverage for parsing/coercion/filters/analytics/OLS/date/normalisation, Playwright route/filter/drill-down/toggle/overflow smoke tests, and self-checking screenshot capture.
- Added a deterministic LGA label placement pass (incident LGAs first, then large LGAs) on top of ECharts `hideOverlap`, so dense LGA clusters stay legible, and opened the States page on Delta's drill-down by default to match the reference when Geography is Nigeria.
- Added mobile-first responsive layouts for 360–2560px, lazy LGA boundary loading only on the States page (the 393 KB LGA file is never fetched on Overview, Patterns, Trends, Media or Method), and per-card failure states so one broken tab does not blank the dashboard.
- Documented the current live-sheet mismatch, launch checks and deployment/custom-domain steps for the EGRI developer.

### Known launch items

- The live Google Sheet still needs the required public tabs/columns before live mode can show figures.
- Polling dates, contact email and custom domain are placeholders to confirm with EGRI.
