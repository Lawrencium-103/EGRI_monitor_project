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

|  |  |
|---|---|
| **Property of** | **Effective Governance Research Institute (EGRI)** |
| **Founder, EGRI** | **Mr. Fahad** |
| **Owner** | **Mr. Segun Jon Dominic** |
| **Developer & Maintainer** | **Lawrence Oladeji** — [github.com/Lawrencium-103](https://github.com/Lawrencium-103) |
| **Repository** | [Lawrencium-103/EGRI_monitor_project](https://github.com/Lawrencium-103/EGRI_monitor_project) |
| **Deployment target** | `https://dashboard.egrinstiute.org` — pending final domain and Google Sheet activation |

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
- **Engineered to ship.** Strict TypeScript, zero-warning ESLint, 47 unit tests, 8 end-to-end tests, self-checking screenshot captures, and a ready GitHub Pages workflow.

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
      <img src="screenshots/patterns-1440.png" alt="Patterns page with category radial bars, monthly category mix, zone heat table and concentration gauges" />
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
| **Method** | How are figures produced? Approved and withdrawn bulletins, definitions, sources, known gaps, CSV downloads and correction contact. |

All views share a persistent filter bar: **Period** (7 days, 30 days, 90 days, Since 1 Jul 2026, custom range), **Geography** (Nigeria, zone or state), **Category group**, and **Status** (**Verified** = all already-verified rows; **Confirmed only** = `Confirmed` or `Resolved`). Filter state is written to the URL hash (`status=verified|confirmed`) so any view can be shared. Every map, chart and table is keyboard reachable, and every chart offers a **View as table** toggle. Category charts use `category_group` as the main label; detailed categories are shown in tables.

## Architecture

```mermaid
flowchart LR
    SHEET["Public Google Sheet<br/>EGRI Election Data"] -->|"Read-only GET<br/>gviz CSV or Sheets API v4"| ADAPTER["src/data/adapters.ts"]
    SAMPLE["Deterministic synthetic CSVs<br/>public/sample/"] --> ADAPTER
    ADAPTER --> SCHEMA["src/data/schema.ts<br/>18-tab allowlist, header/schema validation, types"]
    SCHEMA --> SOURCE["src/data/source.ts<br/>per-tab results, refresh, stale status"]
    SOURCE -.->|"last-good cache"| CACHE[("localStorage")]
    SOURCE --> ANALYTICS["src/lib/*<br/>filters, KPIs, LGA joins, OLS, geo"]
    ANALYTICS --> UI["src/pages/* + src/charts/*<br/>Preact + tree-shaken ECharts"]
    GEO["Local GRID3 boundaries<br/>public/geo/*.json"] --> ANALYTICS
```

### Data integrity and resilience

- **Read-only by design.** The dashboard never writes to the sheet and requires no backend, credentials, or login.
- **Strict 18-tab public allowlist.** The loader requests only the 18 tabs in [`src/data/schema.ts`](src/data/schema.ts). Raw operational tabs (`Incidents`, `External Items`, `Daily Briefs`, `Cleaned Data`) are never requested, read, or used to compute dashboard values.
- **Header validation and warnings.** After each load, the received header is compared with that tab's schema. Missing required columns — or a raw-workbook header returned by gviz — reject the tab, discard its rows, and log a warning with the tab name plus the columns received and expected.
- **`pub_meta` controls the page.** If `pub_meta` is missing or invalid and no valid cached copy exists, the dashboard shows the full **Data not available yet** state with a Retry button. It draws no charts or numbers, shows no header, and shows no Updated time.
- **Per-card failure states.** If any other tab is missing or rejected, only the cards that use it show **Data temporarily unavailable**; the rest of the dashboard keeps working.
- **Reader-controlled Status filter.** `Election Data` is already verified-only. **Verified** shows every sheet row; **Confirmed only** narrows to `Confirmed` or `Resolved`. The browser never decides what counts as verified and never filters by `dup_of` or `urgency`.
- **Confirmed-only casualty figures.** Deaths always use `confirmed_deaths`; reported figures are never used.
- **Per-tab last-good cache.** A failed refresh preserves the last successful rows for that tab while successful tabs update. The cache is written only when `pub_meta` is valid and `pub_meta.status` is `OK`; legacy v1/v2 caches are cleared automatically.
- **One-way external links.** Media headlines link to original reporting with `rel="noopener noreferrer"`.

### Geospatial and analytical depth

- State and LGA choropleths built from simplified **GRID3 Nigeria** boundaries (CC BY 4.0), with label anchors computed using polylabel and a deterministic collision pass for dense LGA clusters.
- The 393 KB LGA boundary file loads only on the **States & LGAs** page; it is never fetched for Overview, Patterns, Trends, Media or Method.
- Browser analytics include state/LGA joins, period-over-period changes, OLS regression with a 95% prediction band, polling-date buckets, moving averages, term/theme aggregation, and CSV export of filtered incidents.
- Media views recompute from filtered headline rows whenever period or geography changes, while using pre-aggregated tabs on the default 30-day Nigeria path.

### Accessibility and performance

- Built toward **WCAG 2.1 AA**: strong contrast, visible gold focus rings, keyboard skip link, explicit `aria-label`s on controls, accessible table captions/headers, map state-select alternatives, and `prefers-reduced-motion` support.
- Every ECharts visual has an accessible label and an equivalent table view.
- ECharts is tree-shaken; fonts use `display=swap` with system fallbacks; assets are static and cache-friendly.
- No horizontal page overflow at **360, 390, 768, 1024, 1280, 1440, 1920 and 2560px**; wide tables scroll inside their own cards and the mobile tab row scrolls only within the header.

### Security and privacy

- Static site deployed to GitHub Pages; no server, database, session, or write path.
- Optional `VITE_SHEETS_API_KEY` is a **referrer-restricted browser key**, expected to be visible in the client bundle. Use application and API restrictions; never ship an unrestricted key or service-account credential.
- No analytics, cookies, trackers, or third-party runtime scripts beyond Google Fonts and the read-only Google data endpoints.
- Local live data is never committed. The repository contains synthetic fixtures only.

## Project status

**Strict live mode is ready, but the public workbook does not yet publish the 18 required dashboard tabs. Live mode therefore shows `Data not available yet`; sample mode is complete and fully functional.**

| Area | Status |
|---|---|
| Six dashboard views, routing, filters, CSV export | Complete |
| Strict 18-tab public loader with header validation and raw-header rejection | Complete |
| `pub_meta` gate, per-card missing-tab states, valid-status-only cache | Complete |
| Sample mode with deterministic synthetic data | Complete and fully functional |
| Unit tests | **47 passing** |
| End-to-end tests | **8 passing** |
| Typecheck, ESLint (zero warnings), production build | Passing |
| Screenshot capture | **14 captures** — every page at 1440 and 390 |
| GitHub Pages workflow | Ready; activate after the initial push |
| Live Google Sheet | **Not ready — 0 of 18 public tabs valid; `Data not available yet` gate shown** |

### Live sheet status — checked 19 December 2026

The public **EGRI Election Data** workbook (`1eyJxC8BqfKKeF0YxNr0-dK7fmeWyim3UjEJq48JWmTo`) is readable with no login, but it currently exposes four raw operational tabs (`Incidents`, `External Items`, `Daily Briefs`, `Cleaned Data`) instead of the 18 public dashboard tabs.

Google's gviz CSV endpoint silently returns the first sheet tab when a requested tab name does not exist. Every request for `pub_meta`, `Election Data`, `agg_kpis`, and the other public tabs therefore comes back with the raw `Incidents` header (`incident_ref, state, lga, category, status, urgency, reported_deaths, ...`). The loader rejects each response because:

- `pub_meta` requires `key, value`, not the raw incident columns.
- The raw header contains blocked markers such as `incident_ref`, `urgency`, `reported_deaths`, `dup_of`, and `description`.
- Every public tab's required columns are missing from the returned header.

`npm run live-check` reports **0 of 18 public tabs valid, 18 rejected**. In live mode the dashboard shows the full **Data not available yet** state with a Retry button, no charts or numbers, no Updated time, and no cache entry.

The stricter public contract remains: `pub_meta`, `Election Data`, `dim_states`, `agg_kpis`, `agg_state`, `agg_lga`, `agg_weekly`, `agg_category_month`, `agg_zone_category`, `pub_state_risk_history`, `pub_bulletins`, `txt_headlines`, `txt_terms`, `txt_themes_weekly`, `txt_outlet_themes`, `ref_themes`, `hist_kpis_daily`, `hist_state_daily`. Exact columns are defined in [`src/data/schema.ts`](src/data/schema.ts) and [`BUILD_PROMPT.md`](BUILD_PROMPT.md). When EGRI publishes those tabs, the loader will validate and display them without code changes.

## Quick start

Requirements: **Node 20 or newer** and npm.

```powershell
git clone https://github.com/Lawrencium-103/EGRI_monitor_project.git
cd EGRI_monitor_project
npm install
npm run dev
```

Open <http://localhost:5173/?source=sample#/overview>. Development uses sample data by default because `.env.development` contains `VITE_DATA_SOURCE=sample`; sample mode can also be forced with `?source=sample` or `#/overview?source=sample`. To view live mode directly, open <http://localhost:5173/?source=live#/overview>; it currently shows **Data not available yet** until EGRI publishes the 18 public tabs.

```powershell
npm run check       # typecheck + lint + 47 unit tests + production build
npm run e2e         # 8 Playwright sample-mode and live-gate tests
npm run screenshots # capture every page at 1440px and 390px into screenshots/
npm run build       # production build in dist/
npm run preview     # preview the production build
```

Maintenance scripts:

```powershell
npm run boundaries  # re-download and simplify GRID3 boundaries (network required)
npm run sample      # regenerate deterministic synthetic fixtures
npm run assets      # regenerate logo.svg, favicon.svg, CNAME and og.png
npm run live-check  # validate the 18 public tabs and reject raw-workbook headers
```

If Playwright's bundled browser is not installed, run `npx playwright install chromium`. The project's scripts can also fall back to an already-installed Chromium build in the Playwright cache.

## Configuration

All site settings live in [`src/config.ts`](src/config.ts):

| Setting | Purpose |
|---|---|
| `sheetId` | Public **EGRI Election Data** Google Sheet ID. Change it here to point at another sheet. |
| `apiKey` | Optional Sheets API v4 key from `VITE_SHEETS_API_KEY`. Empty uses gviz CSV. |
| `refreshMinutes` | Background refresh interval while the tab is visible (15 minutes). |
| `staleAfterMinutes` | Freshness threshold for the **Delayed** pill (180 minutes). |
| `pollingDates` | Polling-date markers on the Trends chart. Current values are placeholders: Presidential `2027-01-16`, Governorship `2027-02-06`. Confirm with EGRI before launch. |
| `timezone` | `Africa/Lagos`. Dates are handled as Lagos calendar dates without browser timezone shifts. |
| `contactEmail` | Address used by **Report a correction** `mailto:` links. Confirm the final public address before launch. |
| `siteUrl` | Canonical public URL used in sharing metadata. |
| `dataSource` | Build/runtime default from `VITE_DATA_SOURCE`: `sample` or `live`. |
| `sampleSince` | Start of the "Since 1 Jul" analysis window (`2026-07-01`). |

### Adding a Sheets API key

Without a key the dashboard uses Google Sheets' gviz CSV endpoint (`docs.google.com`). With a key it uses the Sheets API v4 `values:batchGet` endpoint (`sheets.googleapis.com`) for all tabs in one request.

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
- 47 Vitest unit tests
- Vite production build

Unit tests cover CSV/API parsing and type coercion (including rejection of the raw `Incidents` header for every public tab), filter and URL state, Status filter semantics (Verified = all rows; Confirmed only = `Confirmed` or `Resolved`), unfiltered KPI agreement with `agg_kpis`, OLS against known data, state/LGA normalisation, Lagos date handling, theme/term derivations, polling buckets, LGA joins, `pub_meta` gate behavior, legacy-cache clearing, valid-status-only cache writes, cached refresh fallback, and 37-state map data when every state is empty.

`npm run e2e` runs 8 Playwright checks:

- Every sample route loads without console errors
- Live mode shows **Data not available yet** and no figures for a mismatched sheet response (mocked)
- Live mode against the current public sheet shows **Data not available yet**, requests only the 18 public tab names, rejects raw headers, and leaves no cache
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
4. Add the optional repository secret `VITE_SHEETS_API_KEY` for the Sheets API adapter in production.

The deployment target is `dashboard.egrinstiute.org`, stored in `public/CNAME`. At the DNS provider, create a `CNAME` record for `dashboard` pointing to `<your-github-username>.github.io`, wait for propagation, then enable **Enforce HTTPS** in Pages settings. If deploying to a project URL such as `https://<user>.github.io/<repo>/` without a custom domain, delete `public/CNAME` and update `siteUrl`, Open Graph URLs, and README domain references. Vite's relative `base: "./"` and hash routing keep assets working on project Pages without rewrite rules.

The workflow runs on Ubuntu with Node 20. All local npm scripts are cross-platform and work on Windows.

## Replacing the logo

Replace [`public/brand/logo.svg`](public/brand/logo.svg) with EGRI's official logo (square `viewBox`, ideally transparent background). It renders at 40×40 CSS pixels in the navy header. Update [`public/favicon.svg`](public/favicon.svg) separately if desired. `npm run assets` regenerates the placeholder brand files and `og.png`; do not run it after dropping in the real logo unless the template in [`scripts/generate-assets.mjs`](scripts/generate-assets.mjs) has also been updated.

## Project layout

```text
index.html, src/main.tsx, src/app.tsx, src/styles.css  app shell, router, filters, styles
src/config.ts                                           site settings
src/data/{schema,adapters,source}.ts                    typed 18-tab allowlist, Google/sample adapters, cache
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

- **Live public tabs are not published yet.** The public workbook currently exposes only four raw operational tabs, not the 18 dashboard tabs. Live mode therefore shows **Data not available yet**; this is the expected gate, not a browser error. Publish `pub_meta` and the remaining schema tabs to activate live figures without code changes.
- **Raw operational tabs are permanently excluded from the public dashboard.** gviz can silently return the first raw tab when a public tab name is missing; the loader rejects that header and never admits its rows into app state.
- Polling dates, contact email, `siteUrl`, and the `dashboard.egrinstiute.org` domain are placeholders to confirm with EGRI before public launch.
- Risk approval dates and public-safe 72-hour LGA publication are applied by EGRI before data reaches the sheet; the browser displays the published result and cannot enforce or reveal delayed records.
- Computations happen in the browser. Media cards use aggregate tabs on the default path and recompute from headline rows under filters.
- The Status filter operates only on already-verified `Election Data` rows: **Verified** shows all rows; **Confirmed only** shows `Confirmed` or `Resolved`. The browser never re-verifies rows and never filters by `dup_of` or `urgency`.
- The 95% prediction band uses a two-sided t critical-value table up to 30 degrees of freedom and falls back to 1.96 beyond that. It is an indicative linear range, not a forecast.
- gviz and Sheets API are subject to Google rate limits and the sheet's sharing settings. The referrer-restricted API key is visible in the client, as expected for a static site; the restriction is what protects it.
- Fonts load from Google Fonts with system fallbacks. ECharts, Preact and PapaParse are bundled; no analytics, trackers, cookies, or other third-party scripts are included.
- The 2.5-second first-load target on a mid-range phone over 4G has not been separately benchmarked on a physical device.
- Screenshots in `screenshots/` are generated from synthetic sample mode data and are not real incident figures.

## Ownership & credits

**Election Security Monitor is the property of the Effective Governance Research Institute (EGRI), Kaduna, Nigeria.**

| Role | Credit |
|---|---|
| **Founder, EGRI** | **Mr. Fahad** |
| **Owner** | **Mr. Segun Jon Dominic** |
| **Developer & Maintainer** | **Lawrence Oladeji** — [GitHub profile](https://github.com/Lawrencium-103) · [Project repository](https://github.com/Lawrencium-103/EGRI_monitor_project) |
| **Institution** | **Effective Governance Research Institute (EGRI)** — Kaduna, Nigeria |

For development, collaboration, or project enquiries, contact **Lawrence Oladeji** through [GitHub](https://github.com/Lawrencium-103) or open an issue in the [project repository](https://github.com/Lawrencium-103/EGRI_monitor_project).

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
