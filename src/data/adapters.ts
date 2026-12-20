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
  readonly method: string;
  fetchAll(tabs: TabSpec[]): Promise<RawTabs>;
}

function looksLikeHtml(text: string): boolean {
  const head = text.slice(0, 400).trim().toLowerCase();
  return head.startsWith("<!doctype") || head.startsWith("<html") || head.includes("accounts.google.com/servicelogin");
}

export function parseCsv(text: string): RawTab {
  if (looksLikeHtml(text)) {
    return {
      error: "Google returned an HTML sign-in or access-denied page instead of CSV (share the sheet as Anyone with the link can view, or use VITE_SHEETS_API_KEY)",
    };
  }
  const parsed = Papa.parse<unknown[]>(text, {
    skipEmptyLines: "greedy",
    dynamicTyping: false,
    delimiter: ",",
  });
  if (parsed.errors.length > 0) {
    const first = parsed.errors[0];
    return { error: `CSV parse error: ${first?.message ?? "unknown error"}` };
  }
  const [header, ...rows] = parsed.data;
  return { header, rows };
}

async function getText(url: string, credentials: RequestCredentials = "same-origin"): Promise<string> {
  const response = await fetch(url, { cache: "no-store", redirect: "follow", credentials });
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
  return response.text();
}

async function fetchPublishedCsvTab(tab: TabSpec): Promise<RawTab> {
  const url = `${CONFIG.publishedCsvBase}?gid=${tab.gid}&single=true&output=csv`;
  try {
    return parseCsv(await getText(url, "omit"));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Network request failed" };
  }
}

/** Default live source: public "Publish to web" CSV links, fetched by gid with credentials omitted. */
export class PublishedCsvAdapter implements Adapter {
  readonly method = "published-csv";
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const entries = await Promise.all(
      tabs.map(async (tab): Promise<[TabKey, RawTab]> => [tab.key, await fetchPublishedCsvTab(tab)]),
    );
    return new Map(entries);
  }
}

async function fetchExportTab(tab: TabSpec): Promise<RawTab> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    CONFIG.sheetId,
  )}/export?format=csv&gid=${tab.gid}`;
  try {
    return parseCsv(await getText(url));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Network request failed" };
  }
}

/** Primary method when no API key is set: CSV export by fixed sheet id (gid). */
export class ExportAdapter implements Adapter {
  readonly method = "export";
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const entries = await Promise.all(
      tabs.map(async (tab): Promise<[TabKey, RawTab]> => [tab.key, await fetchExportTab(tab)]),
    );
    return new Map(entries);
  }
}

async function fetchGvizTab(tab: TabSpec): Promise<RawTab> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
    CONFIG.sheetId,
  )}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab.name)}`;
  try {
    return parseCsv(await getText(url));
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Network request failed" };
  }
}

/** Last-resort fallback; strict DICTIONARY validation still applies to every cell. */
export class GvizAdapter implements Adapter {
  readonly method = "gviz";
  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const entries = await Promise.all(
      tabs.map(async (tab): Promise<[TabKey, RawTab]> => [tab.key, await fetchGvizTab(tab)]),
    );
    return new Map(entries);
  }
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export class SheetsApiAdapter implements Adapter {
  readonly method = "sheets-api";
  private titles: Map<number, string> | null = null;

  private async loadTitles(): Promise<Map<number, string>> {
    if (this.titles) return this.titles;
    const params = new URLSearchParams({
      fields: "sheets.properties(sheetId,title)",
      key: CONFIG.apiKey,
    });
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      CONFIG.sheetId,
    )}?${params.toString()}`;
    const response = await fetch(url, { cache: "no-store" });
    let payload: any;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`Sheets API metadata request failed (HTTP ${response.status})`);
    }
    if (!response.ok || payload?.error) {
      throw new Error(payload?.error?.message ?? `Sheets API metadata HTTP ${response.status}`);
    }
    const map = new Map<number, string>();
    for (const sheet of Array.isArray(payload.sheets) ? payload.sheets : []) {
      const gid = Number(sheet?.properties?.sheetId);
      const title = String(sheet?.properties?.title ?? "");
      if (Number.isFinite(gid) && title) map.set(gid, title);
    }
    if (map.size === 0) throw new Error("Sheets API returned no sheet titles");
    this.titles = map;
    return map;
  }

  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    const map: RawTabs = new Map();
    if (tabs.length === 0) return map;
    let titles: Map<number, string>;
    try {
      titles = await this.loadTitles();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sheets API metadata failed";
      for (const tab of tabs) map.set(tab.key, { error: message });
      return map;
    }
    const resolvable: { tab: TabSpec; title: string }[] = [];
    for (const tab of tabs) {
      const title = titles.get(tab.gid);
      if (!title) map.set(tab.key, { error: `${tab.name} (sheet id ${tab.gid}) is missing from the spreadsheet` });
      else resolvable.push({ tab, title });
    }
    if (resolvable.length === 0) return map;

    const params = new URLSearchParams({
      valueRenderOption: "UNFORMATTED_VALUE",
      dateTimeRenderOption: "FORMATTED_STRING",
      key: CONFIG.apiKey,
    });
    for (const { title } of resolvable) params.append("ranges", `${quoteSheetTitle(title)}!A:Z`);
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
      for (const { tab } of resolvable) map.set(tab.key, { error: message });
      return map;
    }

    const valueRanges: any[] = Array.isArray(payload.valueRanges) ? payload.valueRanges : [];
    resolvable.forEach(({ tab }, index) => {
      const range = valueRanges[index];
      if (!range || !Array.isArray(range.values) || range.values.length === 0) {
        map.set(tab.key, { error: `${tab.name} is missing from the sheet response` });
        return;
      }
      const [header, ...rows] = range.values as unknown[][];
      map.set(tab.key, { header, rows });
    });
    return map;
  }
}

export class SampleAdapter implements Adapter {
  readonly method = "sample";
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

/**
 * Tries adapters in order, locks onto the first one that can deliver pub_meta,
 * and uses it for the remaining tabs. Tabs that fail on the locked adapter are
 * retried on the remaining adapters (gviz last, always strictly validated).
 */
export class LiveAdapter implements Adapter {
  private readonly backends: Adapter[];
  private chosen: Adapter | null = null;
  methodsUsed: string[] = [];

  constructor(backends: Adapter[]) {
    this.backends = backends;
  }

  get method(): string {
    return this.chosen?.method ?? "none";
  }

  async fetchAll(tabs: TabSpec[]): Promise<RawTabs> {
    if (tabs.length === 0) return new Map();
    const results: RawTabs = new Map();
    if (!this.chosen) {
      const errorsByTab = new Map<TabKey, string[]>();
      for (const backend of this.backends) {
        const attempt = await backend.fetchAll(tabs);
        const ok = tabs.every((tab) => {
          const raw = attempt.get(tab.key);
          return raw && !raw.error && Array.isArray(raw.header);
        });
        if (ok) {
          this.chosen = backend;
          if (!this.methodsUsed.includes(backend.method)) this.methodsUsed.push(backend.method);
          return attempt;
        }
        for (const tab of tabs) {
          const error = attempt.get(tab.key)?.error;
          if (!error) continue;
          const list = errorsByTab.get(tab.key) ?? [];
          list.push(`${backend.method}: ${error}`);
          errorsByTab.set(tab.key, list);
        }
      }
      for (const tab of tabs) {
        const errors = errorsByTab.get(tab.key) ?? [];
        results.set(tab.key, {
          error: errors.length > 0 ? errors.join("; ") : `${tab.name} could not be loaded by export, Sheets API or gviz`,
        });
      }
      return results;
    }
    const order = [this.chosen, ...this.backends.filter((backend) => backend !== this.chosen)];
    const pending = new Map(tabs.map((tab) => [tab.key, tab]));
    for (const backend of order) {
      if (pending.size === 0) break;
      const list = [...pending.values()];
      const attempt = await backend.fetchAll(list);
      for (const tab of list) {
        const raw = attempt.get(tab.key);
        if (raw && !raw.error && Array.isArray(raw.header)) {
          results.set(tab.key, raw);
          pending.delete(tab.key);
          if (!this.methodsUsed.includes(backend.method)) this.methodsUsed.push(backend.method);
        }
      }
    }
    for (const tab of pending.values()) {
      results.set(tab.key, { error: `${tab.name} could not be loaded by export, Sheets API or gviz` });
    }
    return results;
  }
}

export function createAdapter(mode: "sample" | "live"): Adapter {
  if (mode === "sample") return new SampleAdapter();
  const order: Adapter[] = [new PublishedCsvAdapter()];
  if (CONFIG.apiKey) order.push(new SheetsApiAdapter());
  order.push(new GvizAdapter());
  return new LiveAdapter(order);
}

export function methodOrderLabel(): string[] {
  const order: string[] = ["published-csv"];
  if (CONFIG.apiKey) order.push("sheets-api");
  order.push("gviz");
  return order;
}
