# Build prompt: EGRI Election Security Dashboard

Paste everything below the line into OpenCode, run from the project folder
`C:\Users\user\Documents\Election Monitor`. Put the `design-reference` folder
inside the project folder first.

---

You are building the public **EGRI Election Security Dashboard** for the Effective Governance Research Institute (EGRI), Kaduna, Nigeria. It is a national, public-facing product that professors, analysts and journalists will scrutinise. Build it to production quality, not a demo. Where you can do better than this brief without breaking a rule in it, do so, and say what you changed in the README.

Work in the current folder. Plan first, then build in stages, running the app and checking it after each stage. Do not stop at a skeleton.

## 1. What it is

A static, multi-page dashboard that reads one public Google Sheet, called "EGRI Election Data", and shows verified election-security incidents, risk by state and LGA, trends and media narratives for Nigeria's 2027 elections.

- **Read only.** The dashboard never writes to the sheet and never needs a login.
- **Verified data only.** The sheet already holds only verified, cleaned, public-safe data, prepared every hour by a separate Claude scheduled task. Display what is there. Never try to reach any other file.
- **No backend.** Static files hosted on GitHub Pages under a custom domain.

## 2. Look and feel

Match the mockup in `design-reference/` (screenshots of every page, plus tablet and phone widths). It should be clean, calm and expensive-looking, with no clutter, no emoji, no decorative icons, no "AI" styling, and minimal text: short card titles and a small grey subtitle only.

**Brand, taken from egrinstiute.org:**
- Navy `#1F3A76` (header, primary marks); deep navy `#182C5B` (headings, numbers)
- Gold `#E9C46A` (thin top rule, active tab, highlights); dark gold `#B08A2E`
- Ink `#111A2E`, muted `#5B6477`, lines `#E4E7EE`, page background `#F6F7FA`, cards `#FFFFFF`
- Risk scale: Not assessed `#E9ECF2`, Low `#F5E6B8`, Medium `#E9C46A`, Medium-High `#D8893C`, High `#B5422E`, Critical `#6B1E2A`
- Count scale (navy ramp): `#E3E8F1`, `#C9D3E8`, `#8EA3CF`, `#4D69A8`, `#1F3A76`
- Fonts: **Playfair Display** (page titles, state name in drill-down, brand name) and **Inter** (everything else, tabular numbers). Load from Google Fonts with `display=swap` and system fallbacks.
- Logo: a placeholder circle with "EGRI" in the header. Make it a single file `public/brand/logo.svg` so EGRI's real logo can be dropped in later.

**Modern chart styling:**
- Bars have rounded ends (horizontal) or rounded tops (vertical); horizontal bars use a pill track.
- Ring gauges for shares.
- A radial bar chart for categories.
- Subtle gradients on bars only.
- No 3D, no shadows heavier than `0 1px 2px`, no chart junk.

**Layout:**
- Gold 3px top rule, then the navy header: logo, "Election Security Monitor" in Playfair, "Effective Governance Research Institute" in small gold caps, "Updated {time} WAT" and a status pill on the right.
- Page tabs inside the header.
- A white filter bar.
- A page title (Playfair) with a one-line grey subtitle.
- Cards with 12px radius and 1px border.
- Footer: "Source: EGRI Election Security Monitor · verified records only", plus links to Method, Download CSV and Report a correction.

**Sizing:** content `max-width: 1680px`, fluid padding `clamp(14px, 2.4vw, 36px)`, base text 13.5–15px, KPI numbers `clamp(26px, 2.2vw, 32px)`.

## 3. Hard requirements

1. **No horizontal scrolling at any width from 360px to 2560px.** Cards reflow; maps keep their aspect ratio (`height:auto` plus `aspect-ratio`); wide tables scroll inside their own card only. The header tab row may scroll horizontally on phones only. Test at 360, 390, 768, 1024, 1280, 1440 and 1920 and fix every overflow.
2. **Filters must work and mean something** (see section 6). Every chart, number and table on the page responds to them, except where a card says "All verified".
3. **The map is a real choropleth** of states, with drill-down to real LGA boundaries.
4. **Show state names and values on the map**, and LGA names and values in the drill-down.
5. **Accessibility.**
   - WCAG 2.1 AA contrast.
   - Keyboard reachable everything; visible focus ring in gold.
   - Each map has a select-a-state control as a keyboard alternative.
   - Every chart has an `aria-label` and a "View as table" toggle.
   - `prefers-reduced-motion` respected.
6. **Performance.** First load under 2.5s on a mid-range phone over 4G. Tree-shake ECharts (import only the charts used). LGA boundaries load lazily, only when the States page opens.
7. **Never show** anything not in the sheet. Never compute deaths from anything except `confirmed_deaths`. Never invent values.

## 4. Stack

- **Vite + TypeScript**, vanilla or Preact. Keep dependencies few.
- **Apache ECharts** (tree-shaken) for charts and maps, and **echarts-wordcloud** for the word cloud.
- **papaparse** for CSV.
- **Hash routing**, so it works on GitHub Pages: `#/overview`, `#/states`, `#/states/Delta`, `#/patterns`, `#/trends`, `#/media`, `#/method`.
- Filters live in the URL query, e.g. `#/overview?period=30d&zone=North-West&cat=Violence&status=verified`, so any view can be shared as a link.
- Node 20+. Everything must run on Windows, so use npm scripts and avoid bash-only commands.

## 5. Data connection (the live Google Sheet)

**Public sheet ID:** `1eyJxC8BqfKKeF0YxNr0-dK7fmeWyim3UjEJq48JWmTo`. It is shared as "Anyone with the link: Viewer".

Put all settings in `src/config.ts`:
```ts
export const CONFIG = {
  sheetId: "1eyJxC8BqfKKeF0YxNr0-dK7fmeWyim3UjEJq48JWmTo",
  apiKey: import.meta.env.VITE_SHEETS_API_KEY ?? "",   // optional
  refreshMinutes: 15,
  staleAfterMinutes: 180,
  pollingDates: [ /* confirm with EGRI before launch */
    { label: "Presidential", date: "2027-01-16" },
    { label: "Governorship", date: "2027-02-06" },
  ],
  timezone: "Africa/Lagos",
};
```

Build a data layer (`src/data/`) with two adapters behind one interface. It loads every tab listed below in parallel:

1. **Sheets API v4 adapter**, used when `apiKey` is set:
   - one `values:batchGet` call for all tabs;
   - `valueRenderOption=UNFORMATTED_VALUE` and `dateTimeRenderOption=FORMATTED_STRING`.

   The README must explain how to create a key that is restricted to the Sheets API and to the site's domain by HTTP referrer.
2. **gviz CSV adapter**, used when there is no key:
   - `https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:csv&headers=1&sheet={tab}`;
   - parse with papaparse;
   - coerce types from a schema, not from gviz.

**Data layer rules:**
- **Schema validation.** Define every tab's columns and types (section 5.1). Unknown columns are ignored. Missing required columns: show the error state for that card only, and log the details to the console.
- **Last-good cache.**
  - Keep the last successful load in `localStorage`, wrapped in try/catch. If a refresh fails, keep showing the cached data with a small "Showing data from {time}" notice.
  - Never show a blank dashboard if any good data exists.
- **Refresh** on load, every `refreshMinutes` while the tab is visible, and on tab focus.
- **Status pill** in the header, driven by `pub_meta`:
  - Live (green dot): status OK and fresh;
  - Delayed (gold): `minutes_since_last_news` or the time since `run_finished_lagos` exceeds `staleAfterMinutes`;
  - Paused (grey): last status FAILED. Show the last good time.
  - Tooltip: "Updated {run_finished_lagos} WAT".
- **Sample mode.**
  - Generate realistic synthetic CSV fixtures in the exact schema under `public/sample/`: about 120 incidents over 25 weeks, 37 states, a few dozen LGAs with real names, about 600 headlines.
  - Activate with `?source=sample` or `VITE_DATA_SOURCE=sample`. In sample mode the header pill says "Sample data".
  - Use sample mode for all development and screenshots.
  - Never commit real exported data.
- **Download CSV** on each page exports the currently filtered rows from the browser.

### 5.1 Sheet tabs and columns (exact names)

| Tab | Columns | Notes |
|---|---|---|
| `pub_meta` | key, value | keys: status, run_started_lagos, run_finished_lagos, data_version, verified_incidents, last_news_collected_lagos, minutes_since_last_news, notes |
| `Election Data` | incident_id, date_lagos, week_start, month, time_known, state, zone, lga, category, category_group, status, confirmed_deaths, confirmed_injuries, data_version | one row per verified incident; **the source for all filtered incident views** |
| `dim_states` | state, zone | 37 rows |
| `agg_kpis` | metric, value, change_7d, as_of | unfiltered headline figures |
| `agg_state` | state, zone, risk_level, risk_approved_date, verified_total, verified_30d, verified_prior_30d, confirmed_deaths, confirmed_injuries, last_incident_date | 37 rows; **risk_level comes only from here** |
| `agg_lga` | state, lga, verified_total, verified_30d, confirmed_deaths | "Not recorded" rows allowed |
| `agg_weekly` | week_start, verified_incidents, confirmed_deaths, ma4 | zero-filled from 2026-06-29 |
| `agg_category_month` | month, category_group, category, verified_incidents, confirmed_deaths | |
| `agg_zone_category` | zone, category_group, verified_incidents | |
| `pub_state_risk_history` | state, risk_level, approved_date | |
| `pub_bulletins` | bulletin_id, date, title, summary, status, withdrawn_reason | status Published or Withdrawn |
| `txt_headlines` | published_date, outlet, title, url, state, theme, data_version | last 90 days; **source for filtered media views** |
| `txt_terms` | term, theme, mentions_28d, mentions_prior_28d, change | |
| `txt_themes_weekly` | week_start, theme, headlines | |
| `txt_outlet_themes` | outlet, theme, headlines_90d | |
| `ref_themes` | theme, term | |
| `hist_kpis_daily` | date, verified_incidents, confirmed_deaths, confirmed_injuries, states_affected, high_critical_states | for 7-day change |
| `hist_state_daily` | date, state, risk_level, verified_total | |

Values can be numbers or numeric strings, so coerce them. Treat dates as `YYYY-MM-DD` in Africa/Lagos. Never let the browser's timezone shift a date.

## 6. Filters

There is one filter bar on every page, and its state is kept in the URL.

- **Period:** Last 7 days, Last 30 days (default), Last 90 days, Since 1 Jul 2026, and a custom date range.
- **Geography:** Nigeria (default), a zone, or a state. Picking a state on any map sets this filter.
- **Category:** All, or a category_group (Violence, Intimidation, Misconduct, Information, Other).
- **Status:** Verified (default, meaning Corroborated, Confirmed or Resolved) or Confirmed only.
- **Reset** link.

**How filters apply:**
- Incident cards recompute from `Election Data` rows in the browser.
- Media cards recompute from `txt_headlines`, filtered by period and by state or zone where the headline has one.
- Risk levels are never filtered. They always come from `agg_state`.
- Cards that intentionally ignore a filter say so in their subtitle (for example "All verified" or "Since 1 Jul").

**Consistency check:** when no filters are applied, the browser's totals must equal `agg_kpis`. If they don't, log a console warning and show `agg_kpis` values in the KPI cards, so the official numbers always match the sheet.

## 7. Pages

### Overview
- **Five KPI cards:** Verified incidents, Confirmed deaths, Confirmed injuries, States affected (x / 37 with a ring), High or Critical states (x / 37 with a gold ring). Each shows its change over 7 days from `hist_kpis_daily`.
- **Risk-by-state choropleth** (colour = risk level), with each state's name and its verified incident count drawn on the map.
- **Incidents per week:** rounded columns.
- **Most incidents, last 30 days:** pill bars, top 6 states.
- **By category:** pill bars.
- **Latest bulletins:** three, newest first.

### States & LGAs
- **National choropleth,** with three pill toggles: Risk level / Incidents (period) / Confirmed deaths. Labels show the state name plus the value for the active measure. Hovering shows full details. Clicking a state selects it.
- **Drill-down panel:**
  - state name in Playfair, risk pill, zone and number of LGAs;
  - a select control listing all 37 states;
  - the state's **real LGA boundaries**, shaded by verified incidents (count ramp), with name and value labels on LGAs that have incidents and names on large LGAs;
  - four stats: verified, last 30 days, deaths, "LGAs affected x of y".
- **Below the map:**
  - LGAs in the selected state as ranked pill bars, with "Not recorded" in grey;
  - a state ranking table (state, zone, risk, verified, 30 days, deaths), sortable;
  - incidents by zone.
- The URL `#/states/Delta` opens Delta directly.

### Patterns
- **Category radial bar chart.**
- **Category mix by month:** stacked columns, rounded top segment only.
- **Zone × category heat table.**
- **Concentration rings:** share in the top 5 states, share violent, deaths per incident.
- **Deaths by category:** pill bars.

### Trends
- **Incidents per week,** with an OLS linear trend (dashed) and a 95% prediction band. Compute these in the browser, and only when there are at least 8 weeks with data; otherwise hide the trend and say "Trend shown from 8 weeks of data". Extend the x-axis to the last polling date and draw dashed vertical lines with labels for each polling date in config.
- **Cumulative incidents and deaths.**
- **Incidents by days before the presidential poll,** in buckets.
- **Biggest increases:** a table of the last 30 days vs the prior 30, by state.
- **4-week moving average:** a line over light bars.

### Media
- **Word cloud** from `txt_terms` (size = mentions_28d, colour = theme), recomputed from `txt_headlines` and `ref_themes` when filters change.
- **Rising terms:** change vs the prior 4 weeks.
- **Themes over time:** small multiples on the same scale.
- **Coverage by outlet:** a theme heat table.
- **Latest headlines:** each links to the original article, opening in a new tab with `rel="noopener"`.

### Method
- **Bulletins** with an ID and date. Withdrawn ones appear in a muted red panel with the reason.
- **Definitions:** Verified, Deaths and injuries, Risk level, LGA (72-hour delay), Trend (not a forecast), Media (public headlines only).
- **Sources table,** known gaps, download buttons, Report a correction (a `mailto:` taken from config).
- **Attribution:**
  - LGA and state boundaries: GRID3 Nigeria (CC BY 4.0), shown as a credit line in the footer of the States page and on Method;
  - state map from the same source.

## 8. Maps and boundaries

Use **GRID3 Nigeria boundaries** for both states and LGAs, so they line up exactly.

1. Write `scripts/fetch-boundaries.mjs`, run with `npm run boundaries`. It downloads the LGA layer as GeoJSON from the GRID3 ArcGIS service:
   - endpoint: `https://services3.arcgis.com/BU6Aadhn6tbBEdyk/arcgis/rest/services/NGA_LGA_Boundaries_2/FeatureServer/0/query`;
   - parameters: `where=1=1`, `outFields=statename,lganame,lgacode,statecode`, `outSR=4326`, `f=geojson`;
   - page through the results with `resultOffset` until done. There are 774 features.
2. Simplify with **mapshaper**, a dev dependency. Keep shared borders aligned (topology-aware simplification). Target under 450 KB for the LGA file.
3. Dissolve LGAs by `statename` to make the state layer (under 120 KB).
4. Normalise names: `Fct` becomes `FCT`; match to the sheet's state names (Nasarawa, Akwa Ibom, Cross River and so on).
5. Write `public/geo/states.json` and `public/geo/lgas.json`, and commit them. The site must not call GRID3 at runtime.
6. Join LGAs to `agg_lga` and `Election Data` with a normalised key: lowercase, letters only, so that "Port Harcourt" matches "Port-Harcourt" and "Obio/Akpor" matches "Obio Akpor". Log every unmatched LGA name in sample mode.
7. **Labels:** place them at a pole of inaccessibility (use a small polylabel implementation), not the centroid.
   - Small states get smaller labels and short names (A. Ibom, C. River).
   - Text on dark fills is white; text on light fills is ink with a white halo.
   - Hide labels that would overlap, by priority: states with incidents first.

If the GRID3 download fails, stop and tell me. Do not substitute another source silently.

## 9. Empty, low-data and error states

The real data is thin at launch: there may be only one verified incident. Design for it.
- **Zero or few incidents:** show the real zeros cleanly. Keep the maps drawn with "Not assessed" or zero colours. Charts with no data show a short grey line ("No verified incidents in this period") instead of an empty axis.
- **No bulletins:** "No bulletins published yet."
- **Trend:** hidden below 8 weeks of data, as described above.
- **A tab fails to load:** only that card shows "Data temporarily unavailable". The rest of the page works.
- **Sheet unreachable and no cache:** a full-page calm message with a retry button.

## 10. Deployment

- **GitHub Actions workflow** (`.github/workflows/deploy.yml`) that builds and deploys to GitHub Pages on every push to `main`.
- **Vite `base`** set correctly for Pages. Support a custom domain through `public/CNAME` (placeholder `dashboard.egrinstiute.org`, commented in the README).
- **API key** (if used) as the repository secret `VITE_SHEETS_API_KEY`. It is referrer-restricted, so it is safe in the client bundle. Say this in the README.
- **Content-Security-Policy meta tag** allowing only self, Google Fonts, `docs.google.com` and `sheets.googleapis.com`.
- **Meta and sharing:** Open Graph and Twitter meta with a static share image (`public/og.png`, 1200×630, navy with the title), plus a favicon.
- **`npm run check`** runs a typecheck, lint, unit tests and a production build.

## 11. Tests and checks you must run before you say you are done

1. **Unit tests (Vitest)** covering:
   - CSV and API parsing with type coercion;
   - the filter logic;
   - the aggregates matching `agg_kpis` when unfiltered;
   - the OLS trend against a known dataset;
   - LGA name normalisation;
   - date handling in Africa/Lagos.
2. **Playwright smoke tests** in sample mode:
   - every route loads with no console errors;
   - every filter changes the numbers;
   - clicking a state opens its LGA map;
   - no horizontal overflow at 360, 768, 1280 and 1920, checked with `document.documentElement.scrollWidth <= innerWidth`.
3. **Screenshots** of every page at 1440 and 390 in sample mode, saved to `screenshots/`. Compare them against `design-reference/` and fix any visual gaps.
4. **One run against the live sheet,** then report what loaded and any schema mismatches. If the sheet isn't shared publicly yet, say so and keep sample mode working.

## 12. Deliverables

- The working app, with `npm run dev`, `npm run build`, `npm run check` and `npm run boundaries`.
- A `README.md` written for the EGRI developer (Lawrence). It covers:
  - how to run it on Windows;
  - how to change the sheet ID, polling dates and contact email;
  - how to add an API key;
  - how to deploy and set the custom domain;
  - how to replace the logo;
  - how the data flows (sheet → dashboard, read only);
  - what each page shows;
  - known limitations.
- A short `CHANGELOG.md` listing what you improved beyond this brief.

Do not add analytics, trackers, cookies or third-party scripts beyond those named here.
