import { normalizeDate } from "../lib/dates";

export type ColumnType = "string" | "number" | "integer" | "date";
export type Row = Record<string, string | number>;

export type TabKey =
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
  | "histState";

export interface TabSpec {
  key: TabKey;
  name: string;
  file: string;
  columns: Record<string, ColumnType>;
  required: string[];
}

const spec = (
  key: TabKey,
  name: string,
  columns: Record<string, ColumnType>,
  required?: string[],
): TabSpec => ({
  key,
  name,
  file: `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")}.csv`,
  columns,
  required: required ?? Object.keys(columns),
});

export const TABS: TabSpec[] = [
  spec("meta", "pub_meta", { key: "string", value: "string" }),
  spec("incidents", "Election Data", {
    incident_id: "string",
    date_lagos: "date",
    week_start: "date",
    month: "string",
    time_known: "string",
    state: "string",
    zone: "string",
    lga: "string",
    category: "string",
    category_group: "string",
    status: "string",
    confirmed_deaths: "number",
    confirmed_injuries: "number",
    data_version: "string",
  }),
  spec("states", "dim_states", { state: "string", zone: "string" }),
  spec("kpis", "agg_kpis", { metric: "string", value: "number", change_7d: "number", as_of: "date" }),
  spec("stateAgg", "agg_state", {
    state: "string",
    zone: "string",
    risk_level: "string",
    risk_approved_date: "date",
    verified_total: "number",
    verified_30d: "number",
    verified_prior_30d: "number",
    confirmed_deaths: "number",
    confirmed_injuries: "number",
    last_incident_date: "date",
  }),
  spec("lgaAgg", "agg_lga", {
    state: "string",
    lga: "string",
    verified_total: "number",
    verified_30d: "number",
    confirmed_deaths: "number",
  }),
  spec("weekly", "agg_weekly", {
    week_start: "date",
    verified_incidents: "number",
    confirmed_deaths: "number",
    ma4: "number",
  }),
  spec("categoryMonth", "agg_category_month", {
    month: "string",
    category_group: "string",
    category: "string",
    verified_incidents: "number",
    confirmed_deaths: "number",
  }),
  spec("zoneCategory", "agg_zone_category", {
    zone: "string",
    category_group: "string",
    verified_incidents: "number",
  }),
  spec("riskHistory", "pub_state_risk_history", {
    state: "string",
    risk_level: "string",
    approved_date: "date",
  }),
  spec("bulletins", "pub_bulletins", {
    bulletin_id: "string",
    date: "date",
    title: "string",
    summary: "string",
    status: "string",
    withdrawn_reason: "string",
  }),
  spec("headlines", "txt_headlines", {
    published_date: "date",
    outlet: "string",
    title: "string",
    url: "string",
    state: "string",
    theme: "string",
    data_version: "string",
  }),
  spec("terms", "txt_terms", {
    term: "string",
    theme: "string",
    mentions_28d: "number",
    mentions_prior_28d: "number",
    change: "number",
  }),
  spec("themesWeekly", "txt_themes_weekly", {
    week_start: "date",
    theme: "string",
    headlines: "number",
  }),
  spec("outletThemes", "txt_outlet_themes", {
    outlet: "string",
    theme: "string",
    headlines_90d: "number",
  }),
  spec("refThemes", "ref_themes", { theme: "string", term: "string" }),
  spec("histKpis", "hist_kpis_daily", {
    date: "date",
    verified_incidents: "number",
    confirmed_deaths: "number",
    confirmed_injuries: "number",
    states_affected: "number",
    high_critical_states: "number",
  }),
  spec("histState", "hist_state_daily", {
    date: "date",
    state: "string",
    risk_level: "string",
    verified_total: "number",
  }),
];

export const TAB_BY_KEY = new Map(TABS.map((tab) => [tab.key, tab]));

/**
 * Headers that belong to the private/raw operational workbook tabs
 * (Incidents, External Items, Daily Briefs, Cleaned Data). The public
 * dashboard must never accept rows from those tabs, even if gviz silently
 * returns the workbook's first tab for a missing public tab name.
 */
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

export function coerceNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const text = String(value ?? "")
    .replace(/,/g, "")
    .trim();
  if (!text) return 0;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

export interface ParsedTab {
  rows: Row[];
  error: string | null;
  warnings: string[];
}

/**
 * Converts a header row + data rows into typed records. Unknown columns are
 * dropped; missing required columns make this tab fail without affecting others.
 */
export function parseTab(
  tab: TabSpec,
  headerRow: unknown[] | undefined,
  dataRows: unknown[][],
): ParsedTab {
  const warnings: string[] = [];
  if (!headerRow || headerRow.length === 0) {
    return { rows: [], error: `${tab.name} is empty or missing its header row`, warnings };
  }
  const headers = headerRow.map((header) => String(header ?? "").trim());
  const rawMarker = headers.find((header) => RAW_WORKBOOK_HEADER_MARKERS.has(header.toLowerCase()));
  if (rawMarker) {
    return {
      rows: [],
      error: `${tab.name} returned a raw workbook header ("${rawMarker}") instead of its published schema`,
      warnings,
    };
  }
  const missing = tab.required.filter((column) => !headers.includes(column));
  if (missing.length > 0) {
    return {
      rows: [],
      error: `${tab.name} is missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`,
      warnings,
    };
  }
  const indexes = new Map<string, number>();
  headers.forEach((header, index) => {
    if (tab.columns[header] && !indexes.has(header)) indexes.set(header, index);
  });

  let invalidDates = 0;
  const rows: Row[] = [];
  for (const raw of dataRows) {
    if (!raw || raw.every((cell) => cell === null || cell === undefined || String(cell).trim() === "")) continue;
    const row: Row = {};
    for (const [column, type] of Object.entries(tab.columns)) {
      const index = indexes.get(column);
      const value = index === undefined ? "" : raw[index];
      if (type === "number" || type === "integer") {
        row[column] = type === "integer" ? Math.round(coerceNumber(value)) : coerceNumber(value);
      } else if (type === "date") {
        const normalized = normalizeDate(value);
        if (String(value ?? "").trim() && !normalized) invalidDates += 1;
        row[column] = normalized;
      } else {
        row[column] = value === null || value === undefined ? "" : String(value).trim();
      }
    }
    rows.push(row);
  }
  if (invalidDates > 0) warnings.push(`${tab.name}: ${invalidDates} unreadable date value(s) were left blank`);
  return { rows, error: null, warnings };
}
