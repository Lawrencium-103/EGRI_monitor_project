import { STATE_NAMES, ZONES } from "../lib/geo";

export type Scalar = string | number | null;
export type Row = Record<string, Scalar>;

export type TabKey =
  | "readme"
  | "meta"
  | "incidents"
  | "states"
  | "kpis"
  | "stateAgg"
  | "lgaAgg"
  | "weekly"
  | "categoryMonth"
  | "zoneCategory"
  | "riskHistory"
  | "bulletins"
  | "headlines"
  | "terms"
  | "themesWeekly"
  | "outletThemes"
  | "refThemes"
  | "histKpis"
  | "histState"
  | "dictionary";

export interface TabSpec {
  key: TabKey;
  name: string;
  gid: number;
  file: string;
}

const spec = (key: TabKey, name: string, gid: number): TabSpec => ({
  key,
  name,
  gid,
  file: `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")}.csv`,
});

/** The 20 public tabs, in contract order, with their fixed sheet ids (gids). */
export const TABS: TabSpec[] = [
  spec("readme", "README", 1001),
  spec("meta", "pub_meta", 1002),
  spec("incidents", "Election Data", 1003),
  spec("states", "dim_states", 1004),
  spec("kpis", "agg_kpis", 1005),
  spec("stateAgg", "agg_state", 1006),
  spec("lgaAgg", "agg_lga", 1007),
  spec("weekly", "agg_weekly", 1008),
  spec("categoryMonth", "agg_category_month", 1009),
  spec("zoneCategory", "agg_zone_category", 1010),
  spec("riskHistory", "pub_state_risk_history", 1011),
  spec("bulletins", "pub_bulletins", 1012),
  spec("headlines", "txt_headlines", 1013),
  spec("terms", "txt_terms", 1014),
  spec("themesWeekly", "txt_themes_weekly", 1015),
  spec("outletThemes", "txt_outlet_themes", 1016),
  spec("refThemes", "ref_themes", 1017),
  spec("histKpis", "hist_kpis_daily", 1018),
  spec("histState", "hist_state_daily", 1019),
  spec("dictionary", "DICTIONARY", 1020),
];

export const TAB_BY_KEY = new Map(TABS.map((tab) => [tab.key, tab]));
export const TAB_BY_GID = new Map(TABS.map((tab) => [tab.gid, tab]));
export const META_TAB = TAB_BY_KEY.get("meta") as TabSpec;
export const DICTIONARY_TAB = TAB_BY_KEY.get("dictionary") as TabSpec;

/** Tabs that carry a rows_<tab> key in pub_meta (all except pub_meta itself). */
export const COUNTED_TABS = TABS.filter((tab) => tab.key !== "meta");

export const REQUIRED_META_KEYS = [
  "status",
  "run_started_lagos",
  "run_finished_lagos",
  "data_version",
  "verified_incidents",
  "last_news_collected_lagos",
  "minutes_since_last_news",
  "notes",
  "schema_version",
  "spec_version",
  "last_ok_data_version",
  "checks_passed",
  "news_feed_stale",
  "allow_drop",
  "incident_series_start",
  "headline_window_start",
  "headline_data_start",
  "history_start",
  "timezone",
  "source",
] as const;

export const SUPPORTED_SCHEMA_MAJOR = 6;

const RAW_WORKBOOK_HEADER_MARKERS = new Set(
  [
    "incident_ref",
    "urgency",
    "reported_deaths",
    "reported_injuries",
    "occurred_at_utc",
    "reported_at_utc",
    "dup_of",
    "description",
    "source_id",
    "collected_at_lagos",
    "brief_id",
    "created_at",
    "raw note",
    "raw id",
    "raw collectedAt",
    "raw publishedAt",
    "raw sourceId",
    "raw state",
    "raw status",
    "raw title",
    "raw url",
    "clean collected (Lagos)",
    "clean outlet",
    "clean published date",
    "clean title",
    "clean url",
    "duplicate of earlier row",
  ].map((header) => header.toLowerCase()),
);

export type ColumnKind = "string" | "integer" | "number" | "date" | "month" | "datetime" | "url" | "enum";
export type EnumRef = "states" | "zones" | "themes" | "literal";

export interface DictionaryColumn {
  tab: string;
  column: string;
  meaning: string;
  typeRaw: string;
  kind: ColumnKind;
  enumRef?: EnumRef;
  enumValues?: string[];
  nullable: boolean;
  blankAsZero: boolean;
  key: boolean;
  example: string | null;
}

export type Dictionary = Map<string, DictionaryColumn[]>;

export interface ParsedDictionary {
  dictionary: Dictionary;
  rows: Row[];
  error: string | null;
  warnings: string[];
}

export interface ParsedTab {
  rows: Row[];
  error: string | null;
  warnings: string[];
}

export interface RawLike {
  header?: unknown[];
  rows?: unknown[][];
  error?: string;
}

const THEME_VALUES = ["Violence", "Vote buying", "INEC", "Disinformation", "Security", "Other"];
const DICTIONARY_COLUMNS = ["tab", "column", "meaning", "type", "nullable", "example", "key"];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const ISO_DATETIME = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

function isValidDateParts(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isStrictIsoDate(value: string): boolean {
  const match = value.match(ISO_DATE);
  if (!match) return false;
  return isValidDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
}

function isValidMonth(value: string): boolean {
  const match = value.match(ISO_MONTH);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

function isValidDatetime(value: string): boolean {
  const match = value.match(ISO_DATETIME);
  if (!match) return false;
  if (!isValidDateParts(Number(match[1]), Number(match[2]), Number(match[3]))) return false;
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function parseType(raw: string): Pick<DictionaryColumn, "kind" | "enumRef" | "enumValues"> | null {
  const text = raw.trim();
  if (text === "string" || text === "integer" || text === "number" || text === "date" || text === "month" || text === "datetime" || text === "url") {
    return { kind: text };
  }
  if (text.startsWith("enum:")) {
    const body = text.slice(5).trim();
    const lower = body.toLowerCase();
    if (lower === "37 states") return { kind: "enum", enumRef: "states" };
    if (lower === "6 zones") return { kind: "enum", enumRef: "zones" };
    if (lower.includes("ref_themes theme")) return { kind: "enum", enumRef: "themes" };
    const values = body
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    if (values.length === 0) return null;
    return { kind: "enum", enumRef: "literal", enumValues: values };
  }
  return null;
}

function enumValuesFor(column: DictionaryColumn): string[] {
  if (column.enumRef === "states") return STATE_NAMES;
  if (column.enumRef === "zones") return ZONES;
  if (column.enumRef === "themes") return THEME_VALUES;
  return column.enumValues ?? [];
}

function rawHeaders(raw: RawLike, tabName: string): string[] | string {
  if (raw.error) return raw.error;
  if (!raw.header || raw.header.length === 0) return `${tabName} is empty or missing its header row`;
  const headers = raw.header.map((header) => String(header ?? "").trim());
  const rawMarker = headers.find((header) => RAW_WORKBOOK_HEADER_MARKERS.has(header.toLowerCase()));
  if (rawMarker) {
    return `${tabName} returned a raw workbook header ("${rawMarker}") instead of its published schema`;
  }
  return headers;
}

/**
 * Parses the DICTIONARY tab into a lookup by tab name. The dictionary is the
 * authority for column names, types, nullable rules and key columns.
 */
export function parseDictionary(raw: RawLike, expectedRows?: number): ParsedDictionary {
  const empty: ParsedDictionary = { dictionary: new Map(), rows: [], error: null, warnings: [] };
  const headersOrError = rawHeaders(raw, DICTIONARY_TAB.name);
  if (typeof headersOrError === "string") return { ...empty, error: headersOrError };
  const headers = headersOrError;
  const missing = DICTIONARY_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length > 0) {
    return { ...empty, error: `DICTIONARY is missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}` };
  }
  const dataRows = (raw.rows ?? []).filter(
    (row) => row && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ""),
  );
  if (expectedRows !== undefined && dataRows.length !== expectedRows) {
    return {
      ...empty,
      error: `DICTIONARY has ${dataRows.length} data row${dataRows.length === 1 ? "" : "s"} but pub_meta rows_DICTIONARY is ${expectedRows}`,
    };
  }
  const index = new Map(headers.map((header, position) => [header, position]));
  const at = (row: unknown[], column: string) => row[index.get(column) as number];
  const dictionary: Dictionary = new Map();
  const parsedRows: Row[] = [];
  const errors: string[] = [];
  dataRows.forEach((rawRow, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const tab = String(at(rawRow, "tab") ?? "").trim();
    const column = String(at(rawRow, "column") ?? "").trim();
    const meaning = String(at(rawRow, "meaning") ?? "").trim();
    const typeRaw = String(at(rawRow, "type") ?? "").trim();
    const nullableRaw = String(at(rawRow, "nullable") ?? "").trim();
    const keyRaw = String(at(rawRow, "key") ?? "").trim();
    const exampleRaw = at(rawRow, "example");
    const example = exampleRaw === null || exampleRaw === undefined || String(exampleRaw).trim() === "" ? null : String(exampleRaw).trim();
    if (!tab || !column || !meaning || !typeRaw) {
      errors.push(`row ${rowNumber} is missing tab, column, meaning or type`);
      return;
    }
    const parsedType = parseType(typeRaw);
    if (!parsedType) {
      errors.push(`row ${rowNumber} (${tab}.${column}) has unknown type "${typeRaw}"`);
      return;
    }
    if (nullableRaw !== "yes" && nullableRaw !== "no") {
      errors.push(`row ${rowNumber} (${tab}.${column}) has nullable "${nullableRaw}" (expected yes or no)`);
      return;
    }
    if (keyRaw !== "yes" && keyRaw !== "no") {
      errors.push(`row ${rowNumber} (${tab}.${column}) has key "${keyRaw}" (expected yes or no)`);
      return;
    }
    const entry: DictionaryColumn = {
      tab,
      column,
      meaning,
      typeRaw,
      kind: parsedType.kind,
      enumRef: parsedType.enumRef,
      enumValues: parsedType.enumValues,
      nullable: nullableRaw === "yes",
      blankAsZero: /blank counts as 0/i.test(meaning),
      key: keyRaw === "yes",
      example,
    };
    if (entry.blankAsZero && entry.kind !== "integer" && entry.kind !== "number") {
      errors.push(`row ${rowNumber} (${tab}.${column}) says blank counts as 0 but type is ${typeRaw}`);
      return;
    }
    const existing = dictionary.get(tab) ?? [];
    if (existing.some((item) => item.column === column)) {
      errors.push(`row ${rowNumber} duplicates DICTIONARY entry ${tab}.${column}`);
      return;
    }
    existing.push(entry);
    dictionary.set(tab, existing);
    parsedRows.push({
      tab,
      column,
      meaning,
      type: typeRaw,
      nullable: nullableRaw,
      example,
      key: keyRaw,
    });
  });
  if (errors.length > 0) {
    return { dictionary, rows: [], error: errors[0] ?? "DICTIONARY is invalid", warnings: errors.slice(1) };
  }
  return { dictionary, rows: parsedRows, error: null, warnings: [] };
}

function parseNumeric(value: unknown, integer: boolean): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    if (integer && !Number.isInteger(value)) return null;
    return value;
  }
  const text = String(value ?? "").trim();
  if (!text) return null;
  const cleaned = text.replace(/,/g, "");
  if (integer) {
    if (!/^-?\d+$/.test(cleaned)) return null;
    const parsed = Number(cleaned);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function validateCell(column: DictionaryColumn, raw: unknown): { ok: true; value: Scalar } | { ok: false; reason: string } {
  const blank = raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "");
  if (blank) {
    if (column.nullable) return { ok: true, value: null };
    if (column.blankAsZero) return { ok: true, value: 0 };
    return { ok: false, reason: "blank cell in a non-nullable column" };
  }
  const text = typeof raw === "string" ? raw.trim() : String(raw).trim();
  switch (column.kind) {
    case "string":
      if (raw !== null && typeof raw === "object") return { ok: false, reason: "expected text" };
      return { ok: true, value: text };
    case "url": {
      try {
        const url = new URL(text);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          return { ok: false, reason: `invalid URL protocol "${url.protocol}"` };
        }
        return { ok: true, value: text };
      } catch {
        return { ok: false, reason: `invalid URL "${text.slice(0, 40)}"` };
      }
    }
    case "integer": {
      const parsed = parseNumeric(raw, true);
      return parsed === null ? { ok: false, reason: `expected integer, got "${text.slice(0, 30)}"` } : { ok: true, value: parsed };
    }
    case "number": {
      const parsed = parseNumeric(raw, false);
      return parsed === null ? { ok: false, reason: `expected number, got "${text.slice(0, 30)}"` } : { ok: true, value: parsed };
    }
    case "date": {
      if (typeof raw !== "string") return { ok: false, reason: "date must be YYYY-MM-DD text" };
      return isStrictIsoDate(text) ? { ok: true, value: text } : { ok: false, reason: `invalid date "${text.slice(0, 30)}" (expected YYYY-MM-DD text)` };
    }
    case "month": {
      if (typeof raw !== "string") return { ok: false, reason: "month must be YYYY-MM text" };
      return isValidMonth(text) ? { ok: true, value: text } : { ok: false, reason: `invalid month "${text.slice(0, 30)}" (expected YYYY-MM text)` };
    }
    case "datetime": {
      if (typeof raw !== "string") return { ok: false, reason: "datetime must be YYYY-MM-DD HH:MM text" };
      return isValidDatetime(text) ? { ok: true, value: text } : { ok: false, reason: `invalid datetime "${text.slice(0, 30)}" (expected YYYY-MM-DD HH:MM text)` };
    }
    case "enum": {
      const allowed = enumValuesFor(column);
      return allowed.includes(text) ? { ok: true, value: text } : { ok: false, reason: `value "${text.slice(0, 30)}" is not an allowed enum value` };
    }
  }
}

/**
 * Validates one tab against DICTIONARY, its pub_meta row count, and key
 * uniqueness. Any mismatch rejects the whole tab (rows are discarded).
 */
export function validateTab(
  spec: TabSpec,
  raw: RawLike | undefined,
  dictionary: Dictionary,
  expectedRows?: number,
): ParsedTab {
  const warnings: string[] = [];
  if (!raw) return { rows: [], error: `${spec.name} did not load`, warnings };
  const headersOrError = rawHeaders(raw, spec.name);
  if (typeof headersOrError === "string") return { rows: [], error: headersOrError, warnings };
  const headers = headersOrError;
  const columns = dictionary.get(spec.name);
  if (!columns || columns.length === 0) {
    return { rows: [], error: `DICTIONARY has no column definitions for ${spec.name}`, warnings };
  }
  const expectedNames = columns.map((column) => column.column);
  const headerSet = new Set(headers);
  if (headerSet.size !== headers.length) {
    return { rows: [], error: `${spec.name} has duplicate header names`, warnings };
  }
  const missing = expectedNames.filter((name) => !headerSet.has(name));
  const expectedSet = new Set(expectedNames);
  const extra = headers.filter((name) => !expectedSet.has(name));
  if (missing.length > 0 || extra.length > 0) {
    const parts: string[] = [];
    if (missing.length > 0) parts.push(`missing DICTIONARY column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`);
    if (extra.length > 0) parts.push(`column${extra.length > 1 ? "s" : ""} not in DICTIONARY: ${extra.join(", ")}`);
    return { rows: [], error: `${spec.name} does not match DICTIONARY (${parts.join("; ")})`, warnings };
  }
  const index = new Map(headers.map((header, position) => [header, position]));
  const rawRows = raw.rows ?? [];
  const dataRows = rawRows.filter(
    (row) => row && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ""),
  );
  if (expectedRows !== undefined && dataRows.length !== expectedRows) {
    return {
      rows: [],
      error: `${spec.name} has ${dataRows.length} data row${dataRows.length === 1 ? "" : "s"} but pub_meta expects ${expectedRows}`,
      warnings,
    };
  }
  const keyColumns = columns.filter((column) => column.key).map((column) => column.column);
  const seenKeys = new Map<string, number>();
  const rows: Row[] = [];
  for (let rowIndex = 0; rowIndex < dataRows.length; rowIndex += 1) {
    const rawRow = dataRows[rowIndex] as unknown[];
    const row: Row = {};
    for (const column of columns) {
      const cell = rawRow[index.get(column.column) as number];
      const result = validateCell(column, cell);
      if (!result.ok) {
        return {
          rows: [],
          error: `${spec.name} row ${rowIndex + 2} column ${column.column}: ${result.reason}`,
          warnings,
        };
      }
      row[column.column] = result.value;
    }
    if (keyColumns.length > 0) {
      const keyValue = keyColumns.map((column) => (row[column] === null ? "\u0000" : String(row[column]))).join("\u0001");
      const previous = seenKeys.get(keyValue);
      if (previous !== undefined) {
        return {
          rows: [],
          error: `${spec.name} has a duplicate key (${keyColumns.join(" + ")}) at rows ${previous + 2} and ${rowIndex + 2}`,
          warnings,
        };
      }
      seenKeys.set(keyValue, rowIndex);
    }
    rows.push(row);
  }
  return { rows, error: null, warnings };
}

/**
 * Detects a partially refreshed published sheet: any row with a data_version
 * column that differs from pub_meta.data_version means the tabs come from
 * different hourly runs.
 */
export function findDataVersionMismatch(
  dataVersion: string,
  rawTabs: Map<TabKey, RawLike>,
): string | null {
  if (!dataVersion) return null;
  for (const tab of TABS) {
    const raw = rawTabs.get(tab.key);
    if (!raw || raw.error || !raw.header || !Array.isArray(raw.rows)) continue;
    const headers = raw.header.map((header) => String(header ?? "").trim());
    const versionIndex = headers.indexOf("data_version");
    if (versionIndex < 0) continue;
    for (const row of raw.rows) {
      if (!row || row.every((cell) => cell === null || cell === undefined || String(cell).trim() === "")) continue;
      const value = String(row[versionIndex] ?? "").trim();
      if (value && value !== dataVersion) {
        return `${tab.name} has data_version ${value} but pub_meta has ${dataVersion}`;
      }
    }
  }
  return null;
}

export interface ParsedMeta {
  rows: Row[];
  map: Map<string, string>;
  rowCounts: Partial<Record<TabKey, { key: string; value: number }>>;
  schemaVersion: string;
  major: number | null;
  status: string;
  dataVersion: string;
  error: string | null;
}

function normalizeTabToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Reads pub_meta before any other tab. Validates its shape, required keys,
 * schema major version and the rows_<tab> counts.
 */
export function parsePubMeta(raw: RawLike | undefined): ParsedMeta {
  const empty: ParsedMeta = {
    rows: [],
    map: new Map(),
    rowCounts: {},
    schemaVersion: "",
    major: null,
    status: "",
    dataVersion: "",
    error: null,
  };
  if (!raw) return { ...empty, error: "pub_meta did not load" };
  const headersOrError = rawHeaders(raw, "pub_meta");
  if (typeof headersOrError === "string") return { ...empty, error: headersOrError };
  const headers = headersOrError;
  if (!headers.includes("key") || !headers.includes("value")) {
    return {
      ...empty,
      error: `pub_meta is missing required columns key and value. Received: [${headers.join(", ")}]`,
    };
  }
  const keyIndex = headers.indexOf("key");
  const valueIndex = headers.indexOf("value");
  const dataRows = (raw.rows ?? []).filter(
    (row) => row && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== ""),
  );
  const map = new Map<string, string>();
  const rows: Row[] = [];
  for (let index = 0; index < dataRows.length; index += 1) {
    const rawRow = dataRows[index] as unknown[];
    const key = String(rawRow[keyIndex] ?? "").trim();
    if (!key) return { ...empty, error: `pub_meta row ${index + 2} has a blank key` };
    if (map.has(key)) return { ...empty, error: `pub_meta has a duplicate key "${key}"` };
    const value = String(rawRow[valueIndex] ?? "").trim();
    map.set(key, value);
    rows.push({ key, value });
  }
  const schemaVersion = map.get("schema_version") ?? "";
  const versionMatch = schemaVersion.match(/^(\d+)\.(\d+)$/);
  const major = versionMatch ? Number(versionMatch[1]) : null;
  const status = (map.get("status") ?? "").toUpperCase();
  const dataVersion = map.get("data_version") ?? "";

  const missing = REQUIRED_META_KEYS.filter((key) => !map.has(key));
  if (missing.length > 0) {
    return {
      ...empty,
      rows,
      map,
      schemaVersion,
      major,
      status,
      dataVersion,
      error: `pub_meta is missing required key${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`,
    };
  }
  if (!versionMatch) {
    return { ...empty, rows, map, schemaVersion, major, status, dataVersion, error: `pub_meta schema_version "${schemaVersion || "(blank)"}" is not MAJOR.MINOR` };
  }
  if (major !== SUPPORTED_SCHEMA_MAJOR) {
    return {
      ...empty,
      rows,
      map,
      schemaVersion,
      major,
      status,
      dataVersion,
      error: `schema_version ${schemaVersion}`,
    };
  }
  if (!["RUNNING", "OK", "HELD", "FAILED"].includes(status)) {
    return { ...empty, rows, map, schemaVersion, major, status, dataVersion, error: `pub_meta status "${status || "(blank)"}" is not RUNNING, OK, HELD or FAILED` };
  }
  if (!dataVersion && status === "OK") {
    return { ...empty, rows, map, schemaVersion, major, status, dataVersion, error: "pub_meta data_version is blank" };
  }
  for (const key of ["news_feed_stale", "allow_drop"] as const) {
    const value = map.get(key) ?? "";
    if (value !== "yes" && value !== "no") {
      return { ...empty, rows, map, schemaVersion, major, status, dataVersion, error: `pub_meta ${key} must be yes or no` };
    }
  }

  const rowsEntries = [...map.entries()].filter(([key]) => key.startsWith("rows_"));
  const byToken = new Map<string, { key: string; value: number }>();
  for (const [key, rawValue] of rowsEntries) {
    const value = parseNumeric(rawValue, true);
    if (value === null || value < 0) {
      return { ...empty, rows, map, schemaVersion, major, status, dataVersion, error: `pub_meta ${key} must be a non-negative integer` };
    }
    byToken.set(normalizeTabToken(key.slice(5)), { key, value });
  }
  const rowCounts: Partial<Record<TabKey, { key: string; value: number }>> = {};
  const missingCountKeys: string[] = [];
  for (const tab of COUNTED_TABS) {
    const match = byToken.get(normalizeTabToken(tab.name));
    if (!match) {
      missingCountKeys.push(`rows_${tab.name.replace(/\s+/g, "_")}`);
      continue;
    }
    rowCounts[tab.key] = match;
  }
  if (missingCountKeys.length > 0) {
    return {
      ...empty,
      rows,
      map,
      schemaVersion,
      major,
      status,
      dataVersion,
      error: `pub_meta is missing row count${missingCountKeys.length > 1 ? "s" : ""}: ${missingCountKeys.join(", ")}`,
    };
  }
  return { rows, map, rowCounts, schemaVersion, major, status, dataVersion, error: null };
}
