import { CONFIG } from "../config";
import { formatDay, parseLagosTimestamp, todayLagos } from "../lib/dates";
import { statusNotice } from "../lib/messages";
import { createAdapter, type RawTab, type RawTabs } from "./adapters";
import {
  DICTIONARY_TAB,
  META_TAB,
  SUPPORTED_SCHEMA_MAJOR,
  TABS,
  TAB_BY_KEY,
  findDataVersionMismatch,
  parseDictionary,
  parsePubMeta,
  validateTab,
  type Dictionary,
  type Row,
  type TabKey,
  type TabSpec,
} from "./schema";

export interface TabResult {
  rows: Row[];
  error: string | null;
  fromCache: boolean;
}

export type CoreIssue = "missing" | "update" | "status";

export interface Dataset {
  mode: "sample" | "live";
  tabs: Partial<Record<TabKey, TabResult>>;
  fetchedAt: number;
  savedAt: number;
  asOf: string;
  cacheNotice: string | null;
  coreError: string | null;
  coreKind: CoreIssue | null;
  schemaVersion: string;
  dataVersion: string;
  runStatus: string;
  method: string;
}

interface CachePayload {
  schemaVersion: string;
  dataVersion: string;
  savedAt: number;
  rows: Partial<Record<TabKey, Row[]>>;
}

const CACHE_PREFIX = "egri-dashboard-cache-v4";
const LEGACY_CACHE_PREFIXES = [
  "egri-dashboard-cache-v1:",
  "egri-dashboard-cache-v2:",
  "egri-dashboard-cache-v3",
];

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

function pointerKey(mode: "sample" | "live"): string {
  return `${CACHE_PREFIX}:last:${mode}`;
}

function versionKey(mode: "sample" | "live", dataVersion: string): string {
  return `${CACHE_PREFIX}:${mode}:${dataVersion}`;
}

function readCache(mode: "sample" | "live"): CachePayload | null {
  try {
    const version = localStorage.getItem(pointerKey(mode));
    if (!version) return null;
    const raw = localStorage.getItem(versionKey(mode, version));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.rows) return null;
    if (!parsed.dataVersion || parsed.dataVersion !== version) return null;
    if (!/^6\./.test(String(parsed.schemaVersion ?? ""))) return null;
    return parsed;
  } catch {
    return null;
  }
}

function pruneOldVersions(mode: "sample" | "live", keepVersion: string): void {
  try {
    if (typeof localStorage === "undefined") return;
    const prefix = `${CACHE_PREFIX}:${mode}:`;
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(prefix) && key !== versionKey(mode, keepVersion)) keys.push(key);
    }
    for (const key of keys) localStorage.removeItem(key);
  } catch {
    // Best effort.
  }
}

function writeCache(
  mode: "sample" | "live",
  schemaVersion: string,
  dataVersion: string,
  rows: Partial<Record<TabKey, Row[]>>,
  savedAt: number,
): void {
  try {
    const payload: CachePayload = { schemaVersion, dataVersion, savedAt, rows };
    localStorage.setItem(versionKey(mode, dataVersion), JSON.stringify(payload));
    localStorage.setItem(pointerKey(mode), dataVersion);
    pruneOldVersions(mode, dataVersion);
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

function metaValue(rows: Row[], key: string): string {
  for (const row of rows) {
    if (String(row.key ?? "").trim() === key) return String(row.value ?? "").trim();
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
  const meta = new Map<string, string>();
  for (const row of tabs.meta?.rows ?? []) meta.set(String(row.key), String(row.value ?? ""));
  const stamp =
    parseLagosTimestamp(meta.get("run_finished_lagos")) ??
    parseLagosTimestamp(meta.get("last_news_collected_lagos")) ??
    parseLagosTimestamp(meta.get("run_started_lagos"));
  if (stamp) return stamp.date;
  if (mode === "sample") {
    const agg = (tabs.kpis?.rows ?? []).find((row) => String(row.metric) === "verified_incidents");
    const asOf = parseLagosTimestamp(agg?.as_of);
    if (asOf) return asOf.date;
  }
  return todayLagos();
}

function logTabFailure(tab: TabSpec, error: string, dictionary?: Dictionary, usedCache = false): void {
  const expected = dictionary?.get(tab.name)?.map((column) => column.column) ?? [];
  console.warn(
    `[EGRI data] ${tab.name} was not used: ${error}. Expected columns: [${expected.join(", ")}].${
      usedCache ? " Using cached rows." : ""
    }`,
  );
}

function cachedDataset(mode: "sample" | "live", cached: CachePayload, notice: string | null): Dataset {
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
    cacheNotice: notice,
    coreError: null,
    coreKind: null,
    schemaVersion: cached.schemaVersion,
    dataVersion: cached.dataVersion,
    runStatus: metaValue(tabs.meta?.rows ?? [], "status") || "OK",
    method: "cache",
  };
}

function failedDataset(
  mode: "sample" | "live",
  fetchedAt: number,
  coreKind: CoreIssue,
  coreError: string,
  fields: Partial<Dataset> = {},
): Dataset {
  return {
    mode,
    tabs: {},
    fetchedAt,
    savedAt: fetchedAt,
    asOf: todayLagos(),
    cacheNotice: null,
    coreError,
    coreKind,
    schemaVersion: "",
    dataVersion: "",
    runStatus: "",
    method: "none",
    ...fields,
  };
}

/**
 * Synchronously rebuilds the last successful dataset from localStorage so the
 * dashboard can paint immediately while a fresh load runs in the background.
 * The cache is keyed by pub_meta.data_version; legacy v1-v3 caches are cleared.
 */
export function loadCachedDataset(mode: "sample" | "live"): Dataset | null {
  clearLegacyCaches();
  const cached = readCache(mode);
  if (!cached) return null;
  const metaRows = cached.rows.meta;
  if (!metaRowsValid(metaRows ?? []) || metaValue(metaRows ?? [], "status").toUpperCase() !== "OK") return null;
  return cachedDataset(mode, cached, null);
}

export interface LoadDatasetOptions {
  retryDelayMs?: number;
  retrying?: boolean;
}

const VERSION_RETRY_MS = 60_000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function loadDataset(
  mode: "sample" | "live",
  options: LoadDatasetOptions = {},
): Promise<Dataset> {
  clearLegacyCaches();
  const cached = readCache(mode);
  const fetchedAt = Date.now();
  const adapter = createAdapter(mode);

  let metaRaw: RawTab | undefined;
  try {
    const metaMapRaw = await adapter.fetchAll([META_TAB]);
    metaRaw = metaMapRaw.get("meta");
  } catch (error) {
    metaRaw = { error: error instanceof Error ? error.message : "Could not reach the sheet" };
  }
  const method = adapter.method;
  const metaParsed = parsePubMeta(metaRaw);

  // A major schema change stops immediately with a clear message, even if cached data exists.
  if (metaParsed.error && metaParsed.major !== null && metaParsed.major !== SUPPORTED_SCHEMA_MAJOR) {
    return failedDataset(
      mode,
      fetchedAt,
      "update",
      `The published sheet uses schema_version ${metaParsed.schemaVersion}, but this dashboard supports schema ${SUPPORTED_SCHEMA_MAJOR}.x.`,
      {
        tabs: { meta: { rows: metaParsed.rows, error: metaParsed.error, fromCache: false } },
        schemaVersion: metaParsed.schemaVersion,
        method,
      },
    );
  }

  if (metaParsed.error) {
    if (cached) {
      console.warn(`[EGRI data] pub_meta refresh failed (${metaParsed.error}); showing the last good cached data.`);
      return {
        ...cachedDataset(
          mode,
          cached,
          `Showing the last good data from ${cacheTimeLabel(cached.savedAt)} WAT while the sheet reconnects.`,
        ),
        fetchedAt,
        method,
      };
    }
    console.warn(`[EGRI data] pub_meta was not used: ${metaParsed.error}.`);
    return failedDataset(mode, fetchedAt, "missing", `pub_meta: ${metaParsed.error}`, {
      tabs: { meta: { rows: [], error: metaParsed.error, fromCache: false } },
      schemaVersion: metaParsed.schemaVersion,
      method,
    });
  }

  const status = metaParsed.status;
  if (status !== "OK") {
    const notice = statusNotice(status);
    if (cached) {
      return {
        ...cachedDataset(mode, cached, notice),
        fetchedAt,
        runStatus: status,
        method,
      };
    }
    return failedDataset(mode, fetchedAt, "status", notice, {
      tabs: { meta: { rows: metaParsed.rows, error: null, fromCache: false } },
      schemaVersion: metaParsed.schemaVersion,
      dataVersion: metaParsed.dataVersion,
      runStatus: status,
      method,
    });
  }

  const restTabs = TABS.filter((tab) => tab.key !== "meta");
  let rawTabs: RawTabs;
  try {
    rawTabs = await adapter.fetchAll(restTabs);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not reach the sheet";
    rawTabs = new Map(restTabs.map((tab) => [tab.key, { error: message }]));
  }
  rawTabs.set("meta", metaRaw as RawTab);

  const versionMismatch = findDataVersionMismatch(metaParsed.dataVersion, rawTabs);
  if (versionMismatch && !options.retrying) {
    console.warn(`[EGRI data] Partially refreshed published CSVs (${versionMismatch}); retrying once in 60 seconds.`);
    await wait(options.retryDelayMs ?? VERSION_RETRY_MS);
    return loadDataset(mode, { ...options, retrying: true });
  }
  if (versionMismatch) {
    console.warn(`[EGRI data] Published CSV data_version mismatch persisted after retry (${versionMismatch}).`);
  }

  const warnings: string[] = [];
  const dictionaryRaw = rawTabs.get("dictionary");
  const expectedDictionaryRows = metaParsed.rowCounts.dictionary?.value;
  const dictionaryParsed = parseDictionary(
    dictionaryRaw ?? { error: "DICTIONARY did not load" },
    expectedDictionaryRows,
  );
  const dictionary = dictionaryParsed.dictionary;

  const tabs: Partial<Record<TabKey, TabResult>> = {};
  const freshRows: Partial<Record<TabKey, Row[]>> = {};
  let metaTabError: string | null = null;

  if (dictionaryParsed.error) {
    warnings.push(`DICTIONARY is invalid: ${dictionaryParsed.error}`);
    tabs.dictionary = { rows: [], error: dictionaryParsed.error, fromCache: false };
    for (const tab of TABS) {
      if (tab.key === "dictionary") continue;
      if (tab.key === "meta") {
        metaTabError = `DICTIONARY is invalid: ${dictionaryParsed.error}`;
        tabs.meta = { rows: metaParsed.rows, error: metaTabError, fromCache: false };
        continue;
      }
      tabs[tab.key] = { rows: [], error: `DICTIONARY is invalid: ${dictionaryParsed.error}`, fromCache: false };
    }
  } else {
    warnings.push(...dictionaryParsed.warnings);
    for (const tab of TABS) {
      const raw = tab.key === "meta" ? metaRaw : rawTabs.get(tab.key);
      // README is a human notes tab; Google's CSV export omits trailing blank rows,
      // so its rows_README count is reported but not used to reject the tab.
      const expectedRows = tab.key === "readme" ? undefined : metaParsed.rowCounts[tab.key]?.value;
      const parsed = validateTab(tab, raw, dictionary, expectedRows);
      warnings.push(...parsed.warnings);
      if (parsed.error) {
        logTabFailure(tab, parsed.error, dictionary);
        tabs[tab.key] = { rows: [], error: parsed.error, fromCache: false };
        if (tab.key === "meta") metaTabError = parsed.error;
      } else {
        tabs[tab.key] = { rows: parsed.rows, error: null, fromCache: false };
        freshRows[tab.key] = parsed.rows;
      }
    }
  }

  for (const warning of warnings) console.warn(`[EGRI data] ${warning}`);

  if (metaTabError) {
    return failedDataset(mode, fetchedAt, "missing", `pub_meta: ${metaTabError}`, {
      tabs: { meta: { rows: metaParsed.rows, error: metaTabError, fromCache: false } },
      schemaVersion: metaParsed.schemaVersion,
      dataVersion: metaParsed.dataVersion,
      runStatus: status,
      method,
    });
  }

  const cacheable =
    metaParsed.status === "OK" &&
    Boolean(metaParsed.dataVersion) &&
    Array.isArray(freshRows.meta) &&
    Object.keys(freshRows).length > 0;
  let savedAt = cached?.savedAt ?? fetchedAt;
  if (cacheable) {
    writeCache(mode, metaParsed.schemaVersion, metaParsed.dataVersion, freshRows, fetchedAt);
    savedAt = fetchedAt;
  }

  return {
    mode,
    tabs,
    fetchedAt,
    savedAt,
    asOf: resolveAsOf(mode, tabs),
    cacheNotice: null,
    coreError: null,
    coreKind: null,
    schemaVersion: metaParsed.schemaVersion,
    dataVersion: metaParsed.dataVersion,
    runStatus: status,
    method,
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

export { CONFIG, DICTIONARY_TAB };
