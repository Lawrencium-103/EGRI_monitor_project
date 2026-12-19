import { useEffect, useRef, useState } from "preact/hooks";
import { CATEGORY_GROUPS, CONFIG } from "./config";
import type { Dataset } from "./data/source";
import { loadCachedDataset, loadDataset, metaMap, tabRows } from "./data/source";
import {
  DEFAULT_FILTERS,
  filterIncidents,
  filtersToParams,
  parseFilters,
  resolvePeriod,
  type Filters,
  type Geography,
  type PeriodKind,
} from "./lib/filters";
import { minutesSinceLagos, parseLagosTimestamp } from "./lib/dates";
import { DATA_NOT_AVAILABLE_TITLE } from "./lib/messages";
import { canonicalStateName, STATE_NAMES, ZONES } from "./lib/geo";
import { downloadCsv } from "./lib/csvExport";
import { Notice } from "./components/ui";
import { OverviewPage } from "./pages/Overview";
import { StatesPage } from "./pages/States";
import { PatternsPage } from "./pages/Patterns";
import { TrendsPage } from "./pages/Trends";
import { MediaPage } from "./pages/Media";
import { MethodPage } from "./pages/Method";

type SourceMode = "sample" | "live";
type PageKey = "overview" | "states" | "patterns" | "trends" | "media" | "method";

const PAGE_KEYS: PageKey[] = ["overview", "states", "patterns", "trends", "media", "method"];
const TABS: { key: PageKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "states", label: "States & LGAs" },
  { key: "patterns", label: "Patterns" },
  { key: "trends", label: "Trends" },
  { key: "media", label: "Media" },
  { key: "method", label: "Method" },
];
const PAGE_TITLES: Record<PageKey, string> = {
  overview: "National overview",
  states: "States and LGAs",
  patterns: "Patterns",
  trends: "Trends",
  media: "Media and narratives",
  method: "Bulletins and method",
};

interface RouteState {
  page: PageKey;
  filters: Filters;
  source: SourceMode;
  explicitSource: SourceMode | null;
}

function parseSource(value: string | null): SourceMode | null {
  if (value === "sample" || value === "live") return value;
  return null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readLocation(): RouteState {
  const rawHash = window.location.hash.replace(/^#/, "");
  const queryIndex = rawHash.indexOf("?");
  const rawPath = queryIndex >= 0 ? rawHash.slice(0, queryIndex) : rawHash;
  const rawQuery = queryIndex >= 0 ? rawHash.slice(queryIndex + 1) : "";
  const hashParams = new URLSearchParams(rawQuery);
  const searchParams = new URLSearchParams(window.location.search);
  const explicit =
    parseSource(hashParams.get("source")) ?? parseSource(searchParams.get("source"));
  const source: SourceMode = explicit ?? (CONFIG.dataSource === "sample" ? "sample" : "live");

  const segments = (rawPath || "/overview").split("/").filter(Boolean).map(safeDecode);
  const first = segments[0] ?? "overview";
  let page: PageKey = "overview";
  let pathState = "";
  if (first === "states") {
    page = "states";
    const candidate = segments[1] ? canonicalStateName(segments[1]) : "";
    if (candidate && STATE_NAMES.includes(candidate)) pathState = candidate;
  } else if (PAGE_KEYS.includes(first as PageKey)) {
    page = first as PageKey;
  }

  const filters = parseFilters(rawQuery);
  if (page === "states" && pathState) {
    filters.geography = { type: "state", value: pathState };
  }
  return { page, filters, source, explicitSource: explicit };
}

function buildHash(page: PageKey, filters: Filters, explicitSource: SourceMode | null): string {
  const stateInPath = page === "states" && filters.geography.type === "state" ? filters.geography.value : "";
  let path = `/${page}`;
  if (stateInPath) path += `/${encodeURIComponent(stateInPath)}`;
  const params = filtersToParams(filters);
  if (stateInPath) params.delete("state");
  if (explicitSource) params.set("source", explicitSource);
  const query = params.toString();
  return `#${path}${query ? `?${query}` : ""}`;
}

interface HeaderStatus {
  label: string;
  tone: "live" | "delayed" | "paused" | "sample";
  title: string;
  updated: string;
}

function headerStatus(dataset: Dataset, mode: SourceMode): HeaderStatus {
  const meta = metaMap(dataset);
  const runRaw = (meta.get("run_finished_lagos") ?? "").trim();
  const stamp = parseLagosTimestamp(runRaw);
  const updated = stamp ? stamp.label : "";
  const runLabel = updated ? `Updated ${updated}` : "";
  if (mode === "sample") {
    return {
      label: "Sample data",
      tone: "sample",
      title: runLabel ? `Sample data only · ${runLabel}` : "Sample data only",
      updated,
    };
  }
  const rawStatus = (meta.get("status") ?? "").trim();
  if (rawStatus.toUpperCase() === "FAILED") {
    return {
      label: "Paused",
      tone: "paused",
      title: [runLabel, "Data paused after a failed collection run"].filter(Boolean).join(" · "),
      updated,
    };
  }
  const minutesNews = Number(meta.get("minutes_since_last_news") ?? Number.NaN);
  const sinceRun = stamp ? minutesSinceLagos(stamp) : null;
  const delayed =
    (Number.isFinite(minutesNews) && minutesNews > CONFIG.staleAfterMinutes) ||
    (sinceRun !== null && sinceRun > CONFIG.staleAfterMinutes);
  return {
    label: delayed ? "Delayed" : "Live",
    tone: delayed ? "delayed" : "live",
    title: runLabel || "Published EGRI data",
    updated,
  };
}

function Header({
  page,
  filters,
  explicitSource,
  status,
  onBrandClick,
}: {
  page: PageKey;
  filters: Filters;
  explicitSource: SourceMode | null;
  status: HeaderStatus | null;
  onBrandClick: () => void;
}) {
  const base = import.meta.env.BASE_URL || "./";
  const logo = `${base}brand/logo.svg`;
  const updatedText = status?.updated ? `Updated ${status.updated}` : "";
  return (
    <header className="site-header">
      <div className="header-top">
        <button type="button" className="brand" onClick={onBrandClick} aria-label="EGRI Election Security Monitor home">
          <img className="brand-mark" src={logo} width={40} height={40} alt="" />
          <span className="brand-text">
            <span className="brand-title">Election Security Monitor</span>
            <span className="brand-sub">Effective Governance Research Institute</span>
          </span>
        </button>
        <div className="header-meta">
          {updatedText ? <span className="header-updated">{updatedText}</span> : null}
          {status ? (
            <span className={`status-pill status-${status.tone}`} title={status.title} data-testid="status-pill">
              <span className="status-dot" aria-hidden="true" />
              {status.label}
            </span>
          ) : null}
        </div>
      </div>
      <nav className="site-tabs" aria-label="Pages">
        <div className="tabs-inner">
          {TABS.map((tab) => (
            <a
              key={tab.key}
              className={`tab-link ${page === tab.key ? "is-active" : ""}`}
              href={buildHash(tab.key, filters, explicitSource)}
              aria-current={page === tab.key ? "page" : undefined}
            >
              {tab.label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}

const PERIOD_OPTIONS: { value: PeriodKind; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "since", label: "Since 1 Jul 2026" },
  { value: "custom", label: "Custom range" },
];

function geographyValue(geography: Geography): string {
  if (geography.type === "state") return `state:${geography.value}`;
  if (geography.type === "zone") return `zone:${geography.value}`;
  return "";
}

function FilterBar({
  filters,
  asOf,
  onChange,
}: {
  filters: Filters;
  asOf: string;
  onChange: (filters: Filters) => void;
}) {
  const range = resolvePeriod(filters, asOf);
  const setPeriod = (period: PeriodKind) => {
    if (period === "custom") {
      onChange({
        ...filters,
        period,
        from: filters.period === "custom" && filters.from ? filters.from : range.from,
        to: filters.period === "custom" && filters.to ? filters.to : range.to,
      });
      return;
    }
    onChange({ ...filters, period, from: "", to: "" });
  };
  const setGeography = (raw: string) => {
    let geography: Geography = { type: "nigeria" };
    if (raw.startsWith("zone:")) geography = { type: "zone", value: raw.slice(5) };
    else if (raw.startsWith("state:")) geography = { type: "state", value: raw.slice(6) };
    onChange({ ...filters, geography });
  };

  return (
    <div className="filter-bar">
      <div className="filter-inner">
        <label className="filter-field">
          <span className="filter-label">Period</span>
          <select
            className="filter-select"
            aria-label="Period"
            value={filters.period}
            onChange={(event) => setPeriod((event.currentTarget as HTMLSelectElement).value as PeriodKind)}
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        {filters.period === "custom" ? (
          <div className="filter-custom-range">
            <label className="filter-field">
              <span className="filter-label">From</span>
              <input
                type="date"
                className="filter-date"
                aria-label="From"
                value={filters.from || range.from}
                max={filters.to || range.to}
                onChange={(event) => {
                  const value = (event.currentTarget as HTMLInputElement).value;
                  if (value) onChange({ ...filters, period: "custom", from: value });
                }}
              />
            </label>
            <label className="filter-field">
              <span className="filter-label">To</span>
              <input
                type="date"
                className="filter-date"
                aria-label="To"
                value={filters.to || range.to}
                min={filters.from || range.from}
                onChange={(event) => {
                  const value = (event.currentTarget as HTMLInputElement).value;
                  if (value) onChange({ ...filters, period: "custom", to: value });
                }}
              />
            </label>
          </div>
        ) : null}
        <label className="filter-field">
          <span className="filter-label">Geography</span>
          <select
            className="filter-select"
            aria-label="Geography"
            value={geographyValue(filters.geography)}
            onChange={(event) => setGeography((event.currentTarget as HTMLSelectElement).value)}
          >
            <option value="">Nigeria</option>
            <optgroup label="Zones">
              {ZONES.map((zone) => (
                <option key={zone} value={`zone:${zone}`}>
                  {zone}
                </option>
              ))}
            </optgroup>
            <optgroup label="States">
              {STATE_NAMES.map((state) => (
                <option key={state} value={`state:${state}`}>
                  {state}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="filter-field">
          <span className="filter-label">Category</span>
          <select
            className="filter-select"
            aria-label="Category"
            value={filters.category}
            onChange={(event) =>
              onChange({
                ...filters,
                category: (event.currentTarget as HTMLSelectElement).value as Filters["category"],
              })
            }
          >
            <option value="all">All</option>
            {CATEGORY_GROUPS.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span className="filter-label">Status</span>
          <select
            className="filter-select"
            aria-label="Status"
            value={filters.status}
            onChange={(event) =>
              onChange({
                ...filters,
                status: (event.currentTarget as HTMLSelectElement).value as Filters["status"],
              })
            }
          >
            <option value="verified">Verified</option>
            <option value="confirmed">Confirmed only</option>
          </select>
        </label>
        <button type="button" className="filter-reset link-btn" onClick={() => onChange({ ...DEFAULT_FILTERS })}>
          Reset
        </button>
      </div>
    </div>
  );
}

function Footer({
  filters,
  explicitSource,
  dataset,
  asOf,
}: {
  filters: Filters;
  explicitSource: SourceMode | null;
  dataset: Dataset;
  asOf: string;
}) {
  const rows = filterIncidents(tabRows(dataset, "incidents"), filters, asOf);
  const mailto = `mailto:${CONFIG.contactEmail}?subject=${encodeURIComponent(
    "EGRI Election Security Monitor correction",
  )}`;
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <p className="footer-source">
          Source: EGRI Election Security Monitor · verified records only
        </p>
        <nav className="footer-links" aria-label="Resources">
          <a className="footer-link" href={buildHash("method", filters, explicitSource)}>
            Method
          </a>
          <button
            type="button"
            className="footer-link link-btn"
            disabled={rows.length === 0}
            onClick={() => downloadCsv("egri-filtered-incidents", rows)}
            title={
              rows.length === 0
                ? "No incidents match the current filters"
                : `Download ${rows.length} filtered incident row${rows.length === 1 ? "" : "s"} as CSV`
            }
          >
            Download CSV
          </button>
          <a className="footer-link" href={mailto}>
            Report a correction
          </a>
        </nav>
      </div>
    </footer>
  );
}

function Gate({
  kind,
  message,
  onRetry,
}: {
  kind: "loading" | "error";
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="gate" role={kind === "error" ? "alert" : "status"} aria-live="polite">
      <div className="gate-card">
        <p className="gate-eyebrow">EGRI Election Security Monitor</p>
        {kind === "loading" ? (
          <>
            <h1 className="gate-title">Loading verified records</h1>
            <p className="gate-text">Connecting to the EGRI Election Data sheet.</p>
          </>
        ) : (
          <>
            <h1 className="gate-title">{DATA_NOT_AVAILABLE_TITLE}</h1>
            <p className="gate-text">
              The dashboard needs a valid published <strong>pub_meta</strong> tab before it can show any figures.
              No charts or numbers are displayed until the EGRI Election Data sheet is ready.
            </p>
            {message ? <p className="gate-detail">{message}</p> : null}
            {onRetry ? (
              <button type="button" className="btn-primary" onClick={onRetry}>
                Retry
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<RouteState>(readLocation);
  const [dataset, setDataset] = useState<Dataset | null>(() => loadCachedDataset(readLocation().source));
  const [loading, setLoading] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const datasetRef = useRef<Dataset | null>(dataset);
  datasetRef.current = dataset;
  const mode = route.source;

  useEffect(() => {
    const sync = () => setRoute(readLocation());
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  useEffect(() => {
    setDataset(loadCachedDataset(mode));
    setFatal(null);
  }, [mode]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    setLoading(true);
    const run = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const fresh = await loadDataset(mode);
        if (cancelled) return;
        const previous = datasetRef.current;
        if (fresh.coreError) {
          if (previous && previous.mode === mode && !previous.coreError) {
            setDataset({
              ...previous,
              cacheNotice: "Showing the last good data while the sheet reconnects.",
            });
            setFatal(null);
          } else {
            setDataset(null);
            setFatal(fresh.coreError);
          }
        } else {
          setDataset(fresh);
          setFatal(null);
        }
      } finally {
        if (!cancelled) {
          inFlight = false;
          setLoading(false);
        }
      }
    };
    void run();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void run();
    }, CONFIG.refreshMinutes * 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    const onFocus = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [mode, retryNonce]);

  const previousPageRef = useRef(route.page);
  useEffect(() => {
    document.title = `${PAGE_TITLES[route.page]} · EGRI Election Security Monitor`;
    if (previousPageRef.current !== route.page) {
      previousPageRef.current = route.page;
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
  }, [route.page]);

  const writeHash = (hash: string, push = false) => {
    if (hash === window.location.hash) {
      setRoute(readLocation());
      return;
    }
    if (push) window.history.pushState(null, "", hash);
    else window.history.replaceState(null, "", hash);
    const next = readLocation();
    setRoute(next);
  };

  const updateFilters = (nextFilters: Filters, push = false) => {
    const hash = buildHash(route.page, nextFilters, route.explicitSource);
    writeHash(hash, push);
  };

  const navigatePage = (page: PageKey, nextFilters: Filters = route.filters, push = true) => {
    const hash = buildHash(page, nextFilters, route.explicitSource);
    writeHash(hash, push);
  };

  const handleSelectState = (value: string) => {
    const state = canonicalStateName(value);
    if (!STATE_NAMES.includes(state)) return;
    const nextFilters: Filters = {
      ...route.filters,
      geography: { type: "state", value: state },
    };
    if (route.page === "states") {
      navigatePage("states", nextFilters, true);
    } else {
      updateFilters(nextFilters, true);
    }
  };

  const handleNavigate = (path: string) => {
    const first = path.replace(/^\/+/, "").split("/")[0] ?? "";
    if (PAGE_KEYS.includes(first as PageKey)) {
      navigatePage(first as PageKey, route.filters, true);
    }
  };

  const active = dataset && dataset.mode === mode ? dataset : null;
  if (!active) {
    if (fatal) {
      return (
        <Gate
          kind="error"
          message={fatal}
          onRetry={() => {
            setFatal(null);
            setRetryNonce((value) => value + 1);
          }}
        />
      );
    }
    return <Gate kind="loading" />;
  }

  const status = headerStatus(active, mode);
  const asOf = active.asOf;

  let content;
  if (route.page === "overview") {
    content = (
      <OverviewPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  } else if (route.page === "states") {
    content = (
      <StatesPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  } else if (route.page === "patterns") {
    content = (
      <PatternsPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  } else if (route.page === "trends") {
    content = (
      <TrendsPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  } else if (route.page === "media") {
    content = (
      <MediaPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  } else {
    content = (
      <MethodPage
        dataset={active}
        filters={route.filters}
        asOf={asOf}
        onSelectState={handleSelectState}
        onNavigate={handleNavigate}
      />
    );
  }

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById("main-content");
          main?.focus();
          main?.scrollIntoView();
        }}
      >
        Skip to content
      </a>
      <Header
        page={route.page}
        filters={route.filters}
        explicitSource={route.explicitSource}
        status={status}
        onBrandClick={() => navigatePage("overview", route.filters, true)}
      />
      <FilterBar filters={route.filters} asOf={asOf} onChange={(next) => updateFilters(next)} />
      <main id="main-content" className="content" tabIndex={-1}>
        {active.cacheNotice ? <Notice>{active.cacheNotice}</Notice> : null}
        {content}
      </main>
      <Footer filters={route.filters} explicitSource={route.explicitSource} dataset={active} asOf={asOf} />
      <span className="sr-only" aria-live="polite">
        {loading ? "Refreshing data." : ""}
      </span>
    </div>
  );
}
