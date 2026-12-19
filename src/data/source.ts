import { CONFIG } from "../config";
import { formatDay, normalizeDate, parseLagosTimestamp, todayLagos } from "../lib/dates";
import { createAdapter, type RawTabs } from "./adapters";
import { parseTab, TABS, TAB_BY_KEY, type Row, type TabKey, type TabSpec } from "./schema";

export interface TabResult {
  rows: Row[];
  error: string | null;
  fromCache: boolean;
}

export interface Dataset {
  mode: "sample" | "live";
  tabs: Partial<Record<TabKey, TabResult>>;
  fetchedAt: number;
  savedAt: number;
  asOf: string;
  cacheNotice: string | null;
  coreError: string | null;
}

interface CachePayload {
  savedAt: number;
  rows: Partial<Record<TabKey, Row[]>>;
}

const CACHE_PREFIX = "egri-dashboard-cache-v3";
const LEGACY_CACHE_PREFIXES = ["egri-dashboard-cache-v1:", "egri-dashboard-cache-v2:"];

function clearLegacyCaches(): void {
  try {
    if (typeof localStorage === "undefined") return;
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && LEGACY_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // Storage can be unavailable; cache cleanup is best effort.
  }
}

function cacheKey(mode: "sample" | "live"): string {
  return `${CACHE_PREFIX}:${mode}`;
}

function readCache(mode: "sample" | "live"): CachePayload | null {
  try {
    const raw = localStorage.getItem(cacheKey(mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.rows) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(mode: "sample" | "live", rows: Partial<Record<TabKey, Row[]>>, savedAt: number): void {
  try {
    localStorage.setItem(cacheKey(mode), JSON.stringify({ savedAt, rows }));
  } catch {
    // Storage can be full or disabled; the dashboard still works without it.
  }
}

function cacheTimeLabel(savedAt: number): string {
  const date = new Date(savedAt);
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${day}, ${time}`;
}

function metaRowsValid(rows: Row[] | undefined): boolean {
  return Array.isArray(rows) && rows.length > 0 && rows.some((row) => String(row.key ?? "").trim() !== "");
}

function metaStatus(rows: Row[]): string {
  for (const row of rows) {
    const key = String(row.key ?? "").trim();
    if (key === "status") return String(row.value ?? "").trim();
  }
  return "";
}

export function tabRows(dataset: Dataset | null, key: TabKey): Row[] {
  return dataset?.tabs[key]?.rows ?? [];
}

export function tabError(dataset: Dataset | null, key: TabKey): string | null {
  return dataset?.tabs[key]?.error ?? null;
}

export function metaMap(dataset: Dataset | null): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of tabRows(dataset, "meta")) {
    const key = String(row.key ?? "").trim();
    if (key) map.set(key, String(row.value ?? "").trim());
  }
  return map;
}

function resolveAsOf(mode: "sample" | "live", tabs: Partial<Record<TabKey, TabResult>>): string {
  if (mode === "sample") {
    const meta = new Map<string, string>();
    for (const row of tabs.meta?.rows ?? []) meta.set(String(row.key), String(row.value));
    const stamp =
      parseLagosTimestamp(meta.get("run_finished_lagos")) ??
      parseLagosTimestamp(meta.get("last_news_collected_lagos")) ??
      parseLagosTimestamp(meta.get("run_started_lagos"));
    if (stamp) return stamp.date;
    const incidentDates = (tabs.incidents?.rows ?? [])
      .map((row) => normalizeDate(row.date_lagos))
      .filter(Boolean)
      .sort();
    if (incidentDates.length) return incidentDates[incidentDates.length - 1] as string;
  }
  return todayLagos();
}

function logTabFailure(tab: TabSpec, header: unknown[] | undefined, error: string, usedCache: boolean): void {
  const received = (header ?? []).map((value) => String(value ?? "").trim()).filter(Boolean);
  const expected = Object.keys(tab.columns);
  console.warn(
    `[EGRI data] ${tab.name} was not used: ${error}. Received columns: [${received.join(", ")}]. Expected columns: [${expected.join(
      ", ",
    )}].${usedCache ? " Using cached rows." : ""}`,
  );
}

/**
 * Synchronously rebuilds the last successful dataset from localStorage so the
 * dashboard can paint immediately while a fresh load runs in the background.
 * A cache without valid pub_meta is ignored; legacy v1/v2 caches are cleared.
 */
export function loadCachedDataset(mode: "sample" | "live"): Dataset | null {
  clearLegacyCaches();
  const cached = readCache(mode);
  if (!cached) return null;
  const metaRows = cached.rows.meta;
  if (!metaRowsValid(metaRows) || metaStatus(metaRows ?? []).toUpperCase() !== "OK") return null;

  const tabs: Partial<Record<TabKey, TabResult>> = {};
  for (const tab of TABS) {
    const rows = cached.rows[tab.key];
    if (!Array.isArray(rows)) continue;
    tabs[tab.key] = { rows, error: null, fromCache: true };
  }
  return {
    mode,
    tabs,
    fetchedAt: cached.savedAt,
    savedAt: cached.savedAt,
    asOf: resolveAsOf(mode, tabs),
    cacheNotice: `Showing the last good data from ${cacheTimeLabel(cached.savedAt)} WAT while the sheet reconnects.`,
    coreError: null,
  };
}

export async function loadDataset(mode: "sample" | "live"): Promise<Dataset> {
  clearLegacyCaches();
  const cached = readCache(mode);
  const fetchedAt = Date.now();
  const tabs: Partial<Record<TabKey, TabResult>> = {};
  const freshRows: Partial<Record<TabKey, Row[]>> = {};
  const warnings: string[] = [];
  let anyFresh = false;

  let rawTabs: RawTabs;
  try {
    rawTabs = await createAdapter(mode).fetchAll(TABS);
  } catch (error) {
    rawTabs = new Map(
      TABS.map((tab) => [tab.key, { error: error instanceof Error ? error.message : "Could not reach the sheet" }]),
    );
  }

  for (const tab of TABS) {
    const raw = rawTabs.get(tab.key);
    let rows: Row[] = [];
    let error: string | null = null;
    let headerForLog: unknown[] | undefined;
    if (!raw || raw.error) {
      error = raw?.error ?? `${tab.name} did not load`;
    } else if (raw.header) {
      headerForLog = raw.header;
      const parsed = parseTab(tab, raw.header, raw.rows ?? []);
      rows = parsed.rows;
      error = parsed.error;
      warnings.push(...parsed.warnings);
      if (!error) {
        freshRows[tab.key] = rows;
        anyFresh = true;
      }
    } else {
      error = `${tab.name} is empty or missing its header row`;
    }

    const cachedRows = cached?.rows?.[tab.key];
    const useCache = Boolean(error) && Array.isArray(cachedRows);
    if (useCache) {
      tabs[tab.key] = { rows: cachedRows as Row[], error: null, fromCache: true };
    } else {
      tabs[tab.key] = { rows, error, fromCache: false };
    }
    if (error) logTabFailure(tab, headerForLog, error, useCache);
  }

  const freshMetaRows = freshRows.meta;
  const cacheableMeta = Boolean(freshMetaRows && metaRowsValid(freshMetaRows) && metaStatus(freshMetaRows).toUpperCase() === "OK");
  let savedAt = cached?.savedAt ?? fetchedAt;
  if (anyFresh && cacheableMeta) {
    const nextRows: Partial<Record<TabKey, Row[]>> = { ...(cached?.rows ?? {}), ...freshRows };
    writeCache(mode, nextRows, fetchedAt);
    savedAt = fetchedAt;
  }

  const usedCache = Object.values(tabs).some((tab) => tab?.fromCache);
  const cacheNotice = usedCache
    ? `Showing the last good data from ${cacheTimeLabel(savedAt)} WAT while the sheet reconnects.`
    : null;

  if (warnings.length > 0) {
    for (const warning of warnings) console.warn(`[EGRI data] ${warning}`);
  }

  const effectiveMeta = tabs.meta?.rows ?? [];
  const metaError = tabs.meta?.error ?? null;
  const metaValid = !metaError && metaRowsValid(effectiveMeta);
  const coreError = metaValid ? null : metaError ?? "pub_meta is missing or invalid";

  const asOf = resolveAsOf(mode, tabs);

  return {
    mode,
    tabs,
    fetchedAt,
    savedAt,
    asOf,
    cacheNotice,
    coreError,
  };
}

export function describeTab(tabKey: TabKey): string {
  return TAB_BY_KEY.get(tabKey)?.name ?? tabKey;
}

export function sampleUrlFor(tab: TabSpec): string {
  return `${import.meta.env.BASE_URL || "./"}sample/${tab.file}`;
}

export function asOfLabel(asOf: string): string {
  return formatDay(asOf);
}

export { CONFIG };
