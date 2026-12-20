# Changelog

## 1.4.0 — 2026-12-20

Schema 6.0 live loader via public Publish-to-web CSV links:

- Added `publishedCsvBase` in `src/config.ts`; live mode fetches each of the 20 tabs by fixed sheet id (`gid` 1001–1020) using `{base}?gid={gid}&single=true&output=csv` with `credentials: "omit"`. Sheets API v4 is an optional fallback only when `VITE_SHEETS_API_KEY` is set; gviz remains last with strict validation.
- Rewrote the data layer for schema 6.0: reads `pub_meta` first; accepts only `schema_version` 6.x (clear **Dashboard needs updating** gate for other majors); renders new data only when `status=OK`; keeps cached data for `RUNNING`, `HELD` and `FAILED` with section 11 wording; keys cache by `data_version`.
- Added DICTIONARY-driven validation for all 20 tabs: column names, types (string, integer, number, date, month, datetime, url, enums), nullable rules, blank-counts-as-0, key uniqueness and `rows_<tab>` counts. Blank cells are null, never zero, except where DICTIONARY says otherwise. Dates/months/datetimes are strict Lagos local text.
- Added one automatic retry after 60 seconds when `data_version` differs between tabs in one load.
- Handled today's real state: empty `pub_state_risk_history` shows **No approved risk levels yet**; empty `pub_bulletins` shows **No bulletins yet**; blank `change_7d` hides the change; `news_feed_stale=yes` shows **News last updated {last_news_collected_lagos}** on Media; rising comparisons are hidden until `headline_data_start + 28 days` with **Comparison available from 5 Jan 2027**.
- Updated sample fixtures to schema 6.0: added README and 96-row DICTIONARY, 39 pub_meta keys (including per-tab row counts), strict lowercase enums, `headlines_28d`, and validation through the same DICTIONARY path.
- Saved the contract and publish specification to `docs/schema-contract.pdf` and `docs/data-publish-spec-v6.pdf`.
- Updated CSP `connect-src` for the published-CSV redirect host (`*.googleusercontent.com`).
- Rebuilt `live-check` to report schema_version, status, data_version, method used, rows per tab against `pub_meta`, and DICTIONARY validation. Current live result: schema 6.0, status OK, 20 of 20 tabs valid.
- Added unit/e2e coverage for schema/status/version gates, DICTIONARY validation, retry, cache keys, empty/stale/comparison states and mocked live rendering; 59 unit tests and 11 e2e tests passing.

## 1.3.0 — 2026-12-20

Professional polish and analyst-complete instrumentation:

- Restored the horizontal page tabs inside the navy masthead (matching the design reference and keeping the full width for maps/tables), with a gold active rule, sticky desktop filter bar, and refined masthead gradient.
- Replaced the plain loading gate with a branded full-screen loading experience (EGRI roundel, animated gold progress rule, staged status lines, subtle orbital background) and added skeleton loaders for charts and LGA boundaries. Motion is disabled under `prefers-reduced-motion`.
- Added a **scope bar** to every page: Geography, Period with exact dates, Category, Status, data-as-of date and incident count in scope, with explicit notes where a view ignores a filter.
- Added 14-day KPI sparklines and clearer change labels ("vs prior 7 days", "new in last 7 days") with methodology tooltips.
- Overview: share columns and top-N concentration note, weekly peak summary, risk-map provenance note, category-group shares.
- States: state rank, risk-approved and last-incident dates, expanded "Show all 37" ranking, LGA share column, 72-hour/not-recorded note, period-scope note.
- Patterns: fixed SVG donut rendering (kebab-case stroke attributes), added zone heat-table row/column totals and shading legend, replaced the misleading deaths-per-incident ring with a stat tile, added death shares and denominators.
- Trends: added OLS slope/R²/sample-size summary and full chart legend, explicit comparison windows for biggest increases (positive movers only), polling-date context and moving-average partial-window note.
- Media: theme colour legend for the word cloud, rising-term theme and current/prior counts, per-theme week-over-week deltas, shared-scale note, outlet coverage totals and shading legend, headline theme tags and scope count.
- Method: bulletin summaries, snapshot metadata (data version, run time, refresh cadence), expanded definitions, additional known gaps, and a "How filters apply" table by view.
- Added unit coverage for KPI sparkline series, updated README and design descriptions, and regenerated all 14 screenshots.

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
