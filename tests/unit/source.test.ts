import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABS, type TabKey } from "../../src/data/schema";
import { loadCachedDataset, loadDataset } from "../../src/data/source";
import { DATA_NOT_AVAILABLE_TITLE, NEEDS_UPDATE_TITLE } from "../../src/lib/messages";

class MemoryStorage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  clear(): void {
    this.store.clear();
  }
}

function installStorage(): MemoryStorage {
  const storage = new MemoryStorage();
  vi.stubGlobal("localStorage", storage);
  return storage;
}

function sampleCsvFor(tabKey: TabKey): string {
  const tab = TABS.find((item) => item.key === tabKey);
  if (!tab) throw new Error(`unknown tab ${tabKey}`);
  return fs.readFileSync(path.join(process.cwd(), "public", "sample", tab.file), "utf8");
}

function tweakCsv(csv: string, key: string, value: string): string {
  return csv
    .split(/\r?\n/)
    .map((line) => (line.startsWith(`${key},`) ? `${key},${value}` : line))
    .join("\n");
}

function installLiveFetch(options: {
  metaStatus?: string;
  schemaVersion?: string;
  overrideTab?: (tabKey: TabKey, csv: string) => string;
  requests?: string[];
} = {}): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = new URL(String(input));
      options.requests?.push(String(input));
      if (url.searchParams.get("gid")) {
        const gid = Number(url.searchParams.get("gid"));
        const tab = TABS.find((item) => item.gid === gid);
        if (!tab) return new Response("not found", { status: 404 });
        let csv = sampleCsvFor(tab.key);
        if (tab.key === "meta") {
          if (options.metaStatus) csv = tweakCsv(csv, "status", options.metaStatus);
          if (options.schemaVersion) csv = tweakCsv(csv, "schema_version", options.schemaVersion);
        }
        if (options.overrideTab) csv = options.overrideTab(tab.key, csv);
        return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } });
      }
      if (url.pathname.includes("/gviz/")) {
        const name = url.searchParams.get("sheet") ?? "";
        const tab = TABS.find((item) => item.name === name);
        if (!tab) return new Response("not found", { status: 404 });
        return new Response(sampleCsvFor(tab.key), { status: 200, headers: { "Content-Type": "text/csv" } });
      }
      return new Response("sign in", { status: 401 });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("schema 6.0 live loader", () => {
  it("fetches pub_meta first, then tabs by sheet id (gid), and caches by data_version", async () => {
    const storage = installStorage();
    const requests: string[] = [];
    installLiveFetch({ requests });
    const dataset = await loadDataset("live");
    expect(dataset.coreError).toBeNull();
    expect(dataset.coreKind).toBeNull();
    expect(dataset.schemaVersion).toBe("6.0");
    expect(dataset.runStatus).toBe("OK");
    expect(dataset.dataVersion).toBe("20261219-1632");
    expect(dataset.method).toBe("published-csv");
    expect(requests[0]).toContain("/pub?gid=1002&single=true&output=csv");
    expect(dataset.tabs.incidents?.rows).toHaveLength(120);
    expect(dataset.tabs.states?.rows).toHaveLength(37);
    expect(dataset.tabs.dictionary?.rows).toHaveLength(96);

    expect(requests[0]).toContain("gid=1002");
    for (const tab of TABS) {
      expect(requests.some((url) => url.includes(`gid=${tab.gid}`)), tab.name).toBe(true);
    }
    expect(requests.some((url) => url.includes("sheet="))).toBe(false);

    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key) keys.push(key);
    }
    expect(keys.some((key) => key.includes("egri-dashboard-cache-v4:live:20261219-1632"))).toBe(true);
    expect(loadCachedDataset("live")?.dataVersion).toBe("20261219-1632");
  });

  it("shows Data not available yet when pub_meta is missing or invalid", async () => {
    const storage = installStorage();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = new URL(String(input));
        if (url.searchParams.get("gid")) {
          return new Response(
            "incident_ref,state,lga,category,status,urgency,reported_deaths,reported_injuries,confirmed_deaths,confirmed_injuries,occurred_at_utc,reported_at_utc,dup_of,description\nEGRI-1,Delta,Oshimili South,Other,Confirmed,High,0,0,0,0,,,,",
            { status: 200, headers: { "Content-Type": "text/csv" } },
          );
        }
        return new Response("", { status: 401 });
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dataset = await loadDataset("live");
    expect(dataset.coreError).toBeTruthy();
    expect(dataset.coreError).toContain("pub_meta");
    expect(dataset.coreKind).toBe("missing");
    expect(dataset.tabs.meta?.rows).toEqual([]);
    expect(storage.length).toBe(0);
    expect(DATA_NOT_AVAILABLE_TITLE).toBe("Data not available yet");
    const warnings = warn.mock.calls.map((call) => String(call[0])).join("\n");
    expect(warnings).toContain("pub_meta");
    expect(warnings).toContain("incident_ref");
  });

  it("stops with Dashboard needs updating for a non-6.x schema major", async () => {
    installStorage();
    installLiveFetch({ schemaVersion: "7.0" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dataset = await loadDataset("live");
    expect(dataset.coreKind).toBe("update");
    expect(dataset.coreError).toContain("schema_version 7.0");
    expect(dataset.schemaVersion).toBe("7.0");
    expect(NEEDS_UPDATE_TITLE).toBe("Dashboard needs updating");
    expect(dataset.tabs.incidents).toBeUndefined();
    warn.mockRestore();
  });

  it("keeps earlier data with section 11 wording for RUNNING, HELD and FAILED", async () => {
    const storage = installStorage();
    installLiveFetch();
    const first = await loadDataset("live");
    expect(first.coreError).toBeNull();

    for (const [status, wording] of [
      ["RUNNING", "try again in a few minutes"],
      ["HELD", "ALLOW DROP was not given"],
      ["FAILED", "A check failed; public tables were not written"],
    ] as const) {
      const requests: string[] = [];
      installLiveFetch({ metaStatus: status, requests });
      const dataset = await loadDataset("live");
      expect(dataset.coreError).toBeNull();
      expect(dataset.runStatus).toBe(status);
      expect(dataset.cacheNotice).toContain(wording);
      expect(dataset.tabs.incidents?.fromCache).toBe(true);
      expect(requests).toHaveLength(1);
      expect(requests[0]).toContain("gid=1002");
      expect(storage.getItem("egri-dashboard-cache-v4:last:live")).toBe("20261219-1632");
    }
  });

  it("shows a status gate when a non-OK run has no cache", async () => {
    const storage = installStorage();
    storage.setItem("egri-dashboard-cache-v3:live", '{"savedAt":1,"rows":{}}');
    installLiveFetch({ metaStatus: "FAILED" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dataset = await loadDataset("live");
    expect(dataset.coreKind).toBe("status");
    expect(dataset.coreError).toContain("A check failed; public tables were not written");
    expect(storage.getItem("egri-dashboard-cache-v3:live")).toBeNull();
    expect(loadCachedDataset("live")).toBeNull();
    warn.mockRestore();
  });

  it("fails only the tab whose row count or validation mismatches pub_meta/DICTIONARY", async () => {
    installStorage();
    installLiveFetch({
      overrideTab: (tabKey, csv) =>
        tabKey === "meta"
          ? csv
              .split(/\r?\n/)
              .map((line) => (line.startsWith("rows_dim_states,") ? "rows_dim_states,12" : line))
              .join("\n")
          : csv,
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dataset = await loadDataset("live");
    expect(dataset.coreError).toBeNull();
    expect(dataset.tabs.states?.error).toContain("but pub_meta expects 12");
    expect(dataset.tabs.states?.rows).toEqual([]);
    expect(dataset.tabs.incidents?.error).toBeNull();
    expect(dataset.tabs.incidents?.rows).toHaveLength(120);
    warn.mockRestore();
  });

  it("retries once after a data_version mismatch between tabs in one load", async () => {
    installStorage();
    let metaCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = new URL(String(input));
        const gid = Number(url.searchParams.get("gid"));
        const tab = TABS.find((item) => item.gid === gid);
        if (!tab) return new Response("not found", { status: 404 });
        let csv = sampleCsvFor(tab.key);
        if (tab.key === "meta") {
          metaCalls += 1;
          if (metaCalls === 1) csv = tweakCsv(csv, "data_version", "20261219-1500");
        }
        return new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } });
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dataset = await loadDataset("live", { retryDelayMs: 0 });
    expect(metaCalls).toBe(2);
    expect(dataset.coreError).toBeNull();
    expect(dataset.dataVersion).toBe("20261219-1632");
    expect(dataset.tabs.incidents?.rows).toHaveLength(120);
    expect(warn.mock.calls.map((call) => String(call[0])).join("\n")).toContain("retrying once in 60 seconds");
    warn.mockRestore();
  });

  it("falls back to the last valid data_version cache when a refresh cannot reach the sheet", async () => {
    installStorage();
    installLiveFetch();
    await loadDataset("live");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network offline");
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fallback = await loadDataset("live");
    expect(fallback.coreError).toBeNull();
    expect(fallback.cacheNotice).toContain("Showing the last good data");
    expect(fallback.tabs.meta?.fromCache).toBe(true);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
