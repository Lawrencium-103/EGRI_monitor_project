<div align="center">

<img src="public/brand/logo.svg" alt="EGRI" width="76" height="76" />

# EGRI Election Security Monitor

**Verified election-security intelligence for Nigeria's 2027 elections.**

A public-interest dashboard for verified incidents, state and LGA risk, trends, and media narratives.

**A property of the Effective Governance Research Institute (EGRI), Kaduna, Nigeria.**

![Property of EGRI](https://img.shields.io/badge/property_of-EGRI-1F3A76)
![Status](https://img.shields.io/badge/status-release_candidate-B08A2E)
![Tests](https://img.shields.io/badge/tests-47_unit_%2B_8_E2E-2E7D32)
![Checks](https://img.shields.io/badge/check-typecheck_%C2%B7_lint_%C2%B7_test_%C2%B7_build-1F3A76)
![Responsive](https://img.shields.io/badge/responsive-360px_to_2560px-1F3A76)
![License](https://img.shields.io/badge/license-proprietary-6B1E2A)

[Why this matters](#why-this-matters) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Project status](#project-status) · [Quick start](#quick-start) · [Documentation](#configuration) · [Credits](#ownership--credits)

</div>

<p align="center">
  <img src="public/og.png" alt="EGRI Election Security Monitor — verified election-security incidents, risk by state and LGA, trends and media narratives for Nigeria's 2027 elections" width="100%" />
</p>

|  |  |  |
|---|---|---|
| **Property of** | **Effective Governance Research Institute (EGRI)** | [egrinstiute.org](https://egrinstiute.org/) |
| **Founder, EGRI** | **Mr. Fahad Aliyu Muhammed** | [WhatsApp](https://wa.me/2347089871314) |
| **Owner** | **Mr. John Sunday Dominic** | [WhatsApp](https://wa.me/2348183522116) |
| **Developer & Maintainer** | **Lawrence Oladeji** — [github.com/Lawrencium-103](https://github.com/Lawrencium-103) | [WhatsApp](https://wa.me/2349038819790) · [GitHub](https://github.com/Lawrencium-103) |
| **Repository** | [egriinstitute/Election-Secirity-Monitor](https://github.com/egriinstitute/Election-Secirity-Monitor) | |
| **Deployment target** | `https://dashboard.egrinstiute.org` — pending final domain and Google Sheet activation | |

---

## Why this matters

Nigeria's 2027 election cycle needs a shared evidence base that journalists, researchers, civil-society organisations, and citizens can inspect with confidence. **Election Security Monitor** turns EGRI's verified, public-safe election-security dataset into a calm, fast, and rigorous public dashboard.

It is built as production-grade public infrastructure, not a prototype:

- **Evidence first.** Only verified records are displayed. Deaths come exclusively from confirmed figures. Missing data is named, never invented or quietly substituted.
- **From national picture to local detail.** Interactive choropleths cover all 37 states and the Federal Capital Territory, with drill-down into 774 real Local Government Area boundaries.
- **Analytics in the browser, without a backend.** Filters, period comparisons, state rankings, OLS trend analysis, moving averages, and media-theme views are computed live from published sheet rows.
- **Designed for public trust.** No login, no backend, no cookies, no analytics, and no third-party trackers. The dashboard is a static site that only reads a public Google Sheet.
- **Accessible and responsive.** Every chart has a table alternative, maps have keyboard controls, and the layout is verified from 360px phones to 2560px displays.
- **Resilient under failure.** Each data tab is validated independently, the last good rows are cached per tab, and an unavailable live schema shows a clear gate instead of unverified figures.
- **Engineered to ship.** Strict TypeScript, zero-warning ESLint, 59 unit tests, 11 end-to-end tests, self-checking screenshot captures, and a ready GitHub Pages workflow.

## Screenshots

> All screenshots are rendered from deterministic **synthetic sample data** to demonstrate the finished interface. They are not real incident figures.

<p align="center">
  <img src="screenshots/overview-1440.png" alt="National overview dashboard with KPIs, state risk map, weekly incidents and category breakdown" width="100%" />
</p>
<p align="center"><em>Overview — national picture, risk map, weekly trend, category mix and latest approved bulletins.</em></p>

<table>
  <tr>
    <td width="50%">
      <img src="screenshots/states-delta-1440.png" alt="States and LGAs page with Nigeria risk map and Delta LGA drill-down" />
      <br /><strong>States &amp; LGAs</strong> — national risk map and real LGA drill-down.
    </td>
    <td width="50%">
      <img src="screenshots/patterns-1440.png" alt="Patterns page with category donut, monthly category mix, zone heat table with totals and concentration measures" />
      <br /><strong>Patterns</strong> — category, zone, concentration and confirmed-death analysis.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="screenshots/trends-1440.png" alt="Trends page with weekly incidents, OLS trend, election dates, cumulative totals and moving average" />
      <br /><strong>Trends</strong> — linear trend with 95% prediction band and polling-date context.
    </td>
    <td width="50%">
      <img src="screenshots/media-1440.png" alt="Media and narratives page with word cloud, rising terms, theme sparklines, outlet coverage and latest headlines" />
      <br /><strong>Media</strong> — narrative themes, rising terms, outlet coverage and source headlines.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="screenshots/method-1440.png" alt="Method page with approved and withdrawn bulletins, definitions, sources, known gaps and CSV downloads" />
      <br /><strong>Method</strong> — bulletins, definitions, sources, known gaps and downloads.
    </td>
    <td width="50%">
      <img src="screenshots/states-delta-390.png" alt="Mobile phone view of the States and LGAs page" />
      <br /><strong>Mobile-first</strong> — verified at 360, 390, 768, 1024, 1280, 1440, 1920 and 2560px.
    </td>
  </tr>
</table>

## Product overview

| View | What it answers |
|---|---|
| **Overview** | How many verified incidents, confirmed deaths and confirmed injuries occurred? Which states are most affected, how is the week trending, and what are the latest approved bulletins? |
| **States & LGAs** | Where is risk concentrated? Switch between risk level, period incidents and confirmed deaths, then drill from any state into its LGAs, ranked list, state ranking and zonal totals. |
| **Patterns** | What kinds of incidents dominate, how has the mix changed by month, which zones drive each category, and where is violence concentrated? |
| **Trends** | How are incidents evolving week by week? Includes an OLS linear fit with a 95% prediction band, cumulative totals, days before the presidential poll, biggest 30-day increases and a 4-week moving average. |
| **Media** | What narratives are public headlines amplifying? Theme-coloured word cloud, rising terms, theme trends, outlet coverage and links to original reporting. |
| **Method** | How are figures produced? Approved and withdrawn bulletins with summaries, definitions, snapshot metadata, sources, known gaps, a filter-scope table, CSV downloads and correction contact. |

All views share a persistent filter bar: **Period** (7 days, 30 days, 90 days, Since 1 Jul 2026, custom range), **Geography** (Nigeria, zone or state), **Category group**, and **Status** (**Verified** = all already-verified rows; **Confirmed only** = `Confirmed` or `Resolved`). Filter state is written to the URL hash (`status=verified|confirmed`) so any view can be shared. Every map, chart and table is keyboard reachable, and every chart offers a **View as table** toggle. Category charts use `category_group` as the main label; detailed categories are shown in tables.

Page navigation sits inside the navy masthead as a horizontal tab row (the same pattern as the design reference, so full page width stays free for maps, tables and time series). Every page also opens with a compact **scope bar** stating Geography, Period (with exact dates), Category, Status, data-as-of date and, on incident views, the number of verified incidents in scope. Where a view intentionally ignores a filter, the scope bar and Method page say so explicitly.

The first load shows a branded full-screen loading state (EGRI mark, progress rule and processing stages) followed by skeleton placeholders inside cards while boundaries load; reduced-motion users get a static version. KPI cards include 14-day sparklines, and each chart states its unit, window, denominators and rounding so no figure has to be taken on trust.

## Architecture

```mermaid
flowchart LR
    SHEET["Public Google Sheet<br/>EGRI Election Data"] -->|"Read-only GET<br/>Publish-to-web CSV by gid (optional Sheets API fallback)"| ADAPTER["src/data/adapters.ts"]
    SAMPLE["Deterministic synthetic CSVs<br/>public/sample/"] --> ADAPTER
    ADAPTER --> SCHEMA["src/data/schema.ts<br/>20-tab schema 6.0, DICTIONARY + rows_<tab> validation"]
    SCHEMA --> SOURCE["src/data/source.ts<br/>per-tab results, refresh, stale status"]
    SOURCE -.->|"last-good cache"| CACHE[("localStorage")]
    SOURCE --> ANALYTICS["src/lib/*<br/>filters, KPIs, LGA joins, OLS, geo"]
    ANALYTICS --> UI["src/pages/* + src/charts/*<br/>Preact + tree-shaken ECharts"]
    GEO["Local GRID3 boundaries<br/>public/geo/*.json"] --> ANALYTICS
```

### Data integrity and resilience

- **Read-only by design.** The dashboard never writes to the sheet and requires no backend, credentials, or login.
- **Schema 6.0 published-CSV loader.** The default live source is the sheet's public **Publish to web** CSV link (`publishedCsvBase`), requested per tab by fixed sheet id (`gid` 1001–1020) with `credentials: "omit"`. An optional Sheets API v4 adapter is used when `VITE_SHEETS_API_KEY` is set; gviz is the last fallback. Raw workbook tabs are never requested or accepted.
- **`pub_meta` first.** The loader reads `pub_meta` before anything else. Only `status=OK` new data is rendered; `RUNNING`, `HELD` and `FAILED` keep the last cached data and show the section 11 wording. Any schema major other than 6 stops with **Dashboard needs updating**. `data_version` is the cache key, and a partially refreshed load with mismatched `data_version` values retries once after 60 seconds.
- **DICTIONARY and row-count validation.** `DICTIONARY` (96 entries) is the authority for every tab's column names, types, nullable rules, key columns and "blank counts as 0" rules. Every tab is checked against `pub_meta` `rows_<tab>` counts and key uniqueness; any mismatch rejects that tab and discards its rows. Blank cells are null (never zero) unless DICTIONARY says otherwise; dates, months and datetimes are strict Lagos local text.
- **Real-state handling.** Empty `pub_state_risk_history` shows **No approved risk levels yet**; empty `pub_bulletins` shows **No bulletins yet**; blank `change_7d` hides the change; `news_feed_stale=yes` shows **News last updated {last_news_collected_lagos}** on Media; before `headline_data_start + 28 days` rising arrows are hidden and **Comparison available from 5 Jan 2027** is shown.
- **Per-card failure states.** If a tab other than `pub_meta` fails validation, only the cards that use it show **Data temporarily unavailable**; the rest of the dashboard keeps working.
- **Reader-controlled Status filter.** `Election Data` is already verified-only. **Verified** shows every sheet row; **Confirmed only** narrows to `Confirmed` or `Resolved`. The browser never decides what counts as verified and never filters by `dup_of` or `urgency`.
- **Confirmed-only casualty figures.** Deaths always use `confirmed_deaths`; reported figures are never used.
- **One-way external links.** Media headlines link to original reporting with `rel="noopener noreferrer"`.

### Geospatial and analytical depth

- State and LGA choropleths built from simplified **GRID3 Nigeria** boundaries (CC BY 4.0), with label anchors computed using polylabel and a deterministic collision pass for dense LGA clusters.
- The 393 KB LGA boundary file loads only on the **States & LGAs** page; it is never fetched for Overview, Patterns, Trends, Media or Method.
- Browser analytics include state/LGA joins, period-over-period changes, OLS regression with a 95% prediction band, polling-date buckets, moving averages, term/theme aggregation, and CSV export of filtered incidents.
- Analyst-facing detail is built into every visual: KPI sparklines and prior-period comparisons, shares and denominators alongside counts, heat-table row/column totals and shading legends, OLS slope/R²/sample size with a prediction-band legend, 28-day rising-term counts, outlet totals, shared-scale sparkline notes, and Method definitions/filter-scope documentation.
- Media views recompute from filtered headline rows whenever period or geography changes, while using pre-aggregated tabs on the default 30-day Nigeria path.

### Accessibility and performance

- Built toward **WCAG 2.1 AA**: strong contrast, visible gold focus rings, keyboard skip link, explicit `aria-label`s on controls, accessible table captions/headers, map state-select alternatives, and `prefers-reduced-motion` support.
- Every ECharts visual has an accessible label and an equivalent table view.
- ECharts is tree-shaken; fonts use `display=swap` with system fallbacks; assets are static and cache-friendly.
- No horizontal page overflow at **360, 390, 768, 1024, 1280, 1440, 1920 and 2560px**; wide tables scroll inside their own cards and the mobile tab row scrolls only within the header.

### Security and privacy

- Static site deployed to GitHub Pages; no server, database, session, or write path.
- Optional `VITE_SHEETS_API_KEY` is a **referrer-restricted browser key**, expected to be visible in the client bundle. Use application and API restrictions; never ship an unrestricted key or service-account credential.
- CSP `connect-src` allows only self, `docs.google.com`, `sheets.googleapis.com` and `*.googleusercontent.com` (the published-CSV redirect host).
- No analytics, cookies, trackers, or third-party runtime scripts beyond Google Fonts and the read-only Google data endpoints.
- Local live data is never committed. The repository contains synthetic fixtures only.

## Project status

**Live mode works against the published schema 6.0 sheet: 20 of 20 tabs validate via Publish-to-web CSV links. Sample mode remains complete and fully functional.**

| Area | Status |
|---|---|
| Six dashboard views, routing, filters, CSV export | Complete |
| Schema 6.0 loader: gid fetch, `pub_meta` first, DICTIONARY + `rows_<tab>` validation | Complete |
| `pub_meta` status/version rules, `data_version` cache key, mismatch retry | Complete |
| Sample mode with deterministic synthetic schema 6.0 fixtures (DICTIONARY + 39 pub_meta keys) | Complete and fully functional |
| Unit tests | **59 passing** |
| End-to-end tests | **11 passing** |
| Typecheck, ESLint (zero warnings), production build | Passing |
| Screenshot capture | **14 captures** — every page at 1440 and 390 |
| GitHub Pages workflow | Ready; activate after the initial push |
| Live Google Sheet | **20 of 20 public tabs valid — schema 6.0, status OK** |

### Live sheet status — checked 20 December 2026

`npm run live-check` uses the same Publish-to-web CSV base URL as the app:

- Method that worked: `published-csv` (`https://docs.google.com/spreadsheets/d/e/2PACX-1vS0RhKsZhElBUnZjibBhIsB0LD95VrTm13hkkseJPUe_6yJL3fd_dCjX1r4obA5InCyq07hTVJpeDsS/pub?gid={1001–1020}&single=true&output=csv`)
- `schema_version`: `6.0`, `status`: `OK`, `data_version`: `20261220-1237`
- DICTIONARY validation: OK — 96 entries
- **20 of 20 public tabs valid**: README, `pub_meta` (39 keys), `Election Data` (1), `dim_states` (37), `agg_kpis` (6), `agg_state` (37), `agg_lga` (1), `agg_weekly` (25), `agg_category_month` (1), `agg_zone_category` (1), `pub_state_risk_history` (0), `pub_bulletins` (0), `txt_headlines` (581), `txt_terms` (30), `txt_themes_weekly` (10), `txt_outlet_themes` (46), `ref_themes` (30), `hist_kpis_daily` (1), `hist_state_daily` (37), `DICTIONARY` (96).

Today's real state is handled explicitly: one verified incident (Delta), 6 confirmed deaths, 5 confirmed injuries, all risk levels Not assessed, empty bulletins and risk history, blank `change_7d` hidden, `news_feed_stale=yes` notice on Media, and pending 28-day comparison from 5 Jan 2027.

Contract and publish specification are saved in [`docs/schema-contract.pdf`](docs/schema-contract.pdf) and [`docs/data-publish-spec-v6.pdf`](docs/data-publish-spec-v6.pdf).

## Quick start

Requirements: **Node 20 or newer** and npm.

```powershell
git clone https://github.com/egriinstitute/Election-Secirity-Monitor.git
cd Election-Secirity-Monitor
npm install
npm run dev
```

Open <http://localhost:5173/?source=sample#/overview>. Development uses sample data by default because `.env.development` contains `VITE_DATA_SOURCE=sample`; sample mode can also be forced with `?source=sample` or `#/overview?source=sample`. To view the live sheet, open <http://localhost:5173/?source=live#/overview>.

```powershell
npm run check       # typecheck + lint + 59 unit tests + production build
npm run e2e         # 11 Playwright sample-mode and live-loader tests
npm run screenshots # capture every page at 1440px and 390px into screenshots/
npm run build       # production build in dist/
npm run preview     # preview the production build
```

Maintenance scripts:

```powershell
npm run boundaries  # re-download and simplify GRID3 boundaries (network required)
npm run sample      # regenerate deterministic synthetic schema 6.0 fixtures
npm run assets      # regenerate logo.svg, favicon.svg, CNAME and og.png
npm run live-check  # schema/status/version + rows vs pub_meta + DICTIONARY validation
```

If Playwright's bundled browser is not installed, run `npx playwright install chromium`. The project's scripts can also fall back to an already-installed Chromium build in the Playwright cache.

## Configuration

All site settings live in [`src/config.ts`](src/config.ts):

| Setting | Purpose |
|---|---|
| `sheetId` | Public **EGRI Election Data** Google Sheet ID. |
| `publishedCsvBase` | Default live source: the sheet's **Publish to web** CSV base URL. Tabs are requested as `{base}?gid={1001–1020}&single=true&output=csv` with `credentials: "omit"`. |
| `apiKey` | Optional Sheets API v4 key from `VITE_SHEETS_API_KEY`; when set it is added as a fallback after published CSV. |
| `refreshMinutes` | Background refresh interval while the tab is visible (15 minutes). |
| `staleAfterMinutes` | Freshness threshold for the **Delayed** pill (180 minutes). |
| `pollingDates` | Polling-date markers on the Trends chart. Current values are placeholders: Presidential `2027-01-16`, Governorship `2027-02-06`. Confirm with EGRI before launch. |
| `timezone` | `Africa/Lagos`. Dates are handled as Lagos calendar dates without browser timezone shifts. |
| `contactEmail` | Address used by **Report a correction** `mailto:` links. Confirm the final public address before launch. |
| `siteUrl` | Canonical public URL used in sharing metadata. |
| `dataSource` | Build/runtime default from `VITE_DATA_SOURCE`: `sample` or `live`. |
| `sampleSince` | Start of the "Since 1 Jul" analysis window (`2026-07-01`). |

### Optional Sheets API key

By default the dashboard uses the public **Publish to web** CSV links (no key needed). If `VITE_SHEETS_API_KEY` is set, the Sheets API v4 adapter (metadata gid→title lookup, then `values:batchGet` by title) is available as a fallback after the published CSV source, with gviz strictly last.

1. In Google Cloud Console, create or select a project.
2. Enable **Google Sheets API**.
3. Under **Credentials → Create credentials → API key**, create a key.
4. Restrict **API restrictions** to **Google Sheets API** only.
5. Restrict **Application restrictions** to **HTTP referrers (websites)** and add the site origins, for example `https://dashboard.egrinstiute.org/*` and, for local live testing, `http://localhost:5173/*`.
6. Add the key to `.env.local` for local testing:

   ```powershell
   VITE_SHEETS_API_KEY=your-referrer-restricted-key
   ```

   For production, add it as the GitHub repository secret `VITE_SHEETS_API_KEY`.

A referrer-restricted key is expected to be present in the client bundle and is not a traditional secret. Never use an unrestricted key or a service-account credential in this static site.

## Tests and verification

`npm run check` runs:

- TypeScript (`tsc --noEmit`)
- ESLint with zero warnings
- 59 Vitest unit tests
- Vite production build

Unit tests cover CSV parsing and HTML-error rejection, DICTIONARY parsing and per-cell type/nullable/enum/key validation, raw-workbook header rejection, `pub_meta` schema/status/key/row-count parsing, published CSV gid URLs and fallback order, `data_version` mismatch retry, section 11 status notices, schema-major update gate, `data_version` cache keys, filter and URL state, Status semantics, unfiltered KPI agreement with `agg_kpis`, nullable `change_7d`, OLS against known data, state/LGA normalisation, Lagos date handling, theme/term derivations, polling buckets, LGA joins and 37-state maps.

`npm run e2e` runs 11 Playwright checks:

- Every sample route loads without console errors
- Live mode shows **Data not available yet** for invalid `pub_meta` and clears legacy caches
- Live mode reads `pub_meta` first by gid and rejects raw headers
- Live mode renders a validated schema 6.0 sheet with empty risk/bulletins, hidden blank `change_7d`, stale news note and pending 28-day comparison message
- Live mode stops with **Dashboard needs updating** for a non-6.x schema major
- A non-OK run keeps cached data and shows the contract's section 11 wording
- Every filter changes KPI figures and URL state (Period, Geography, Category, Status, custom range)
- Media updates under filters
- Clicking a state map opens the LGA drill-down
- Map/chart table toggles work
- No horizontal overflow at 360, 390, 768, 1024, 1280, 1440, 1920 and 2560px on every route

`npm run screenshots` captures full-page renders at 1440×900 and 390×844 for every page and fails on console errors or overflow.

## Deployment

1. Push the repository to GitHub with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Every push to `main` (or a manual run) executes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): `npm ci`, `npm run check`, upload `dist/`, deploy to GitHub Pages.
4. No key is required for live data (published CSV links are public). Optionally add the repository secret `VITE_SHEETS_API_KEY` to enable the Sheets API fallback.

The deployment target is `dashboard.egrinstiute.org`, stored in `public/CNAME`. At the DNS provider, create a `CNAME` record for `dashboard` pointing to `<your-github-username>.github.io`, wait for propagation, then enable **Enforce HTTPS** in Pages settings. If deploying to a project URL such as `https://<user>.github.io/<repo>/` without a custom domain, delete `public/CNAME` and update `siteUrl`, Open Graph URLs, and README domain references. Vite's relative `base: "./"` and hash routing keep assets working on project Pages without rewrite rules.

The workflow runs on Ubuntu with Node 20. All local npm scripts are cross-platform and work on Windows.

## Replacing the logo

Replace [`public/brand/logo.svg`](public/brand/logo.svg) with EGRI's official logo (square `viewBox`, ideally transparent background). It renders at 40×40 CSS pixels in the navy header. Update [`public/favicon.svg`](public/favicon.svg) separately if desired. `npm run assets` regenerates the placeholder brand files and `og.png`; do not run it after dropping in the real logo unless the template in [`scripts/generate-assets.mjs`](scripts/generate-assets.mjs) has also been updated.

## Project layout

```text
index.html, src/main.tsx, src/app.tsx, src/styles.css  app shell, router, filters, styles
src/config.ts                                           site settings
src/data/{schema,adapters,source}.ts                    schema 6.0 tabs, DICTIONARY validation, adapters, cache
src/lib/{dates,filters,derive,ols,geo,polylabel,...}.ts browser analytics and helpers
src/charts/{echarts,maps}.ts                            tree-shaken ECharts and map options
src/components/*                                        chart card, table toggle, KPIs, UI
src/pages/*                                             six page implementations
public/sample/                                          synthetic CSVs in exact schema
public/geo/{states,lgas}.json                            simplified GRID3 boundaries
public/brand/logo.svg, public/favicon.svg, public/og.png, public/CNAME
scripts/                                                boundaries, sample, assets, screenshots, live check
tests/unit/*.test.ts                                    Vitest coverage
tests/e2e/smoke.spec.ts                                 Playwright smoke and overflow checks
screenshots/                                            captured page screenshots (1440 and 390)
```

## Known limitations and launch items

- **Published CSVs refresh a few minutes after each hourly run.** If `pub_meta` and a data tab carry different `data_version` values in one load, the app retries once after 60 seconds.
- **README row count.** Google's CSV export omits trailing blank rows, so README's exported count can differ from `rows_README`; README is a human notes tab, so its DICTIONARY columns are validated but its row count is not enforced.
- **Raw operational tabs are permanently excluded from the public dashboard.** The loader uses only the 20 published public tabs by gid and rejects raw-workbook headers.
- Polling dates, contact email, `siteUrl`, and the `dashboard.egrinstiute.org` domain are placeholders to confirm with EGRI before public launch.
- Risk approval dates and public-safe 72-hour LGA publication are applied by EGRI before data reaches the sheet; the browser displays the published result and cannot enforce or reveal delayed records.
- Computations happen in the browser. Media cards use aggregate tabs on the default path and recompute from headline rows under filters.
- The Status filter operates only on already-verified `Election Data` rows: **Verified** shows all rows; **Confirmed only** shows `Confirmed` or `Resolved`. The browser never re-verifies rows and never filters by `dup_of` or `urgency`.
- The 95% prediction band uses a two-sided t critical-value table up to 30 degrees of freedom and falls back to 1.96 beyond that. It is an indicative linear range, not a forecast.
- Published CSV links, gviz and Sheets API are subject to Google rate limits. Optional API keys are referrer-restricted and visible in the client, as expected for a static site.
- Fonts load from Google Fonts with system fallbacks. ECharts, Preact and PapaParse are bundled; no analytics, trackers, cookies, or other third-party scripts are included.
- The 2.5-second first-load target on a mid-range phone over 4G has not been separately benchmarked on a physical device.
- Screenshots in `screenshots/` are generated from synthetic sample mode data and are not real incident figures.

## Ownership & credits

**Election Security Monitor is the property of the Effective Governance Research Institute (EGRI), Kaduna, Nigeria.**

| Role | Name | Contact |
|---|---|---|
| **Founder, EGRI** | **Mr. Fahad Aliyu Muhammed** | [egrinstiute.org](https://egrinstiute.org/) · [WhatsApp](https://wa.me/2347089871314) |
| **Owner** | **Mr. John Sunday Dominic** | [WhatsApp](https://wa.me/2348183522116) |
| **Developer & Maintainer** | **Lawrence Oladeji** — [GitHub profile](https://github.com/Lawrencium-103) · [Project repository](https://github.com/egriinstitute/Election-Secirity-Monitor) | [WhatsApp](https://wa.me/2349038819790) · [GitHub](https://github.com/Lawrencium-103) |

For development, collaboration, or project enquiries, contact **Lawrence Oladeji** through [GitHub](https://github.com/Lawrencium-103) or open an issue in the [project repository](https://github.com/egriinstitute/Election-Secirity-Monitor).

Dashboard data corrections use the configured EGRI correction contact in [`src/config.ts`](src/config.ts); confirm the final public address with EGRI before launch.

Boundary data: **GRID3 Nigeria (CC BY 4.0)**. State and LGA maps use the same source.

## License and ownership notice

Copyright © 2026 **Effective Governance Research Institute (EGRI)**. All rights reserved.

This repository, its source code, visual design, dashboard content, and related materials are proprietary property of EGRI. No license is granted for redistribution, sublicensing, or commercial use without prior written permission from EGRI.

## Changelog

See [`CHANGELOG.md`](CHANGELOG.md) for the improvement list beyond the original brief.

---

<div align="center">
  <strong>EGRI Election Security Monitor</strong><br/>
  Verified records only. Built for public understanding.<br/><br/>
  A property of the <strong>Effective Governance Research Institute (EGRI)</strong>, Kaduna, Nigeria.
</div>
