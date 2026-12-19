import Papa from "papaparse";
import { CONFIG } from "../config";
import type { TabKey, TabSpec } from "./schema";

export interface RawTab {
  header?: unknown[];
  rows?: unknown[][];
  error?: string;
}

export type RawTabs = Map<TabKey, RawTab>;

export interface Adapter {
  fetchAll(tabs: TabSpec[]): Promise<RawTabs>;
}

export function parseCsv(text: string): RawTab {
  const parsed = Papa.parse<unknown[]>(text, {
    skipEmptyLines: "greedy",
    dynamicTyping: false,
  });
  if (parsed.errors.length > 0) {
    const first = parsed.errors[0];
    return { error: `CSV parse error: ${first?.message ?? "unknown error"}` };
  }
  const [header, ...rows] = parsed.data;
  return { header, rows };
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url, { cache: "no-store", redirect: "follow" });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
  return response.text();
}

async function fetchGvizTab(name: string): Promise<RawTab> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    CONFIG.sheetId,
  )}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(name)}`;
  try {
    return parseCsv(await getText(url));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Network request failed" };
  }
}

export class GvizAdapter implements Adapter {
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const entries = await Promise.all(
      tabs.map(async (tab): Promise<[TabKey, RawTab]> => [tab.key, await fetchGvizTab(tab.name)]),
    );
    return new Map(entries);
  }
}

export class SampleAdapter implements Adapter {
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const base = import.meta.env.BASE_URL || "./";
    const entries = await Promise.all(
      tabs.map(async (tab): Promise<[TabKey, RawTab]> => {
        try {
          const url = `${base}sample/${tab.file}`;
          return [tab.key, parseCsv(await getText(url))];
        } catch (error) {
          return [tab.key, { error: error instanceof Error ? error.message : "Sample file could not be loaded" }];
        }
      }),
    );
    return new Map(entries);
  }
}

async function fetchSheetsApiTabs(specs: { name: string }[]): Promise<RawTab[]> {
  const params = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "FORMATTED_STRING",
    key: CONFIG.apiKey,
  });
  for (const spec of specs) params.append("ranges", `'${spec.name}'!A:Z`);
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    CONFIG.sheetId,
  )}/values:batchGet?${params.toString()}`;

  let payload: any;
  try {
    const response = await fetch(url, { cache: "no-store" });
    payload = await response.json();
    if (!response.ok || payload?.error) {
      throw new Error(payload?.error?.message ?? `HTTP ${response.status}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sheets API request failed";
    return specs.map(() => ({ error: message }));
  }

  const valueRanges: any[] = Array.isArray(payload.valueRanges) ? payload.valueRanges : [];
  return specs.map((spec, index) => {
    const range = valueRanges[index];
    if (!range || !Array.isArray(range.values) || range.values.length === 0) {
      return { error: `${spec.name} is missing from the sheet response` };
    }
    const [header, ...rows] = range.values as unknown[][];
    return { header, rows };
  });
}

export class SheetsApiAdapter implements Adapter {
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const results = await fetchSheetsApiTabs(tabs);
    const map: RawTabs = new Map();
    tabs.forEach((tab, index) => {
      map.set(tab.key, results[index] ?? { error: `${tab.name} is missing from the sheet response` });
    });
    return map;
  }
}

export function createAdapter(mode: "sample" | "live"): Adapter {
  if (mode === "sample") return new SampleAdapter();
  if (CONFIG.apiKey) return new SheetsApiAdapter();
  return new GvizAdapter();
}
