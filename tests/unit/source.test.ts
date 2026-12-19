import { afterEach, describe, expect, it, vi } from "vitest";
import { TABS } from "../../src/data/schema";
import { loadCachedDataset, loadDataset } from "../../src/data/source";
import { DATA_NOT_AVAILABLE_TITLE } from "../../src/lib/messages";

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

const INCIDENTS_HEADER = [
  "incident_ref",
  "state",
  "lga",
  "category",
  "status",
  "urgency",
  "reported_deaths",
  "reported_injuries",
  "confirmed_deaths",
  "confirmed_injuries",
  "occurred_at_utc",
  "reported_at_utc",
  "dup_of",
  "description",
];

function installStorage(): MemoryStorage {
  const storage = new MemoryStorage();
  vi.stubGlobal("localStorage", storage);
  return storage;
}

function installMatchingHeaderFetch(): void {
  const body = `${INCIDENTS_HEADER.join(",")}\nEGRI-1,Delta,Oshimili South,Other,Confirmed,High,0,0,0,0,,,,`;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status: 200, headers: { "Content-Type": "text/csv" } })),
  );
}

function installValidFetch(metaStatus = "OK"): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = new URL(String(input));
      const sheet = url.searchParams.get("sheet") ?? "";
      if (sheet === "pub_meta") {
        const meta = [
          "key,value",
          `status,${metaStatus}`,
          "run_started_lagos,2026-12-19 16:31",
          "run_finished_lagos,2026-12-19 17:18",
          "data_version,2026-12-19.1",
          "verified_incidents,0",
        ].join("\n");
        return new Response(meta, { status: 200, headers: { "Content-Type": "text/csv" } });
      }
      const tab = TABS.find((item) => item.name === sheet);
      const header = tab ? Object.keys(tab.columns).join(",") : "unknown";
      return new Response(`${header}\n`, { status: 200, headers: { "Content-Type": "text/csv" } });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("strict live loader", () => {
  it("shows Data not available yet when pub_meta is missing or invalid", async () => {
    const storage = installStorage();
    installMatchingHeaderFetch();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const dataset = await loadDataset("live");

    expect(dataset.coreError).toBeTruthy();
    expect(dataset.coreError).toContain("pub_meta");
    expect(dataset.tabs.meta?.rows).toEqual([]);
    expect(storage.getItem("egri-dashboard-cache-v3:live")).toBeNull();
    expect(DATA_NOT_AVAILABLE_TITLE).toBe("Data not available yet");

    const warnings = warn.mock.calls.map((call) => String(call[0])).join("\n");
    expect(warnings).toContain("pub_meta");
    expect(warnings).toContain("Received columns");
    expect(warnings).toContain("incident_ref");
    expect(warnings).toContain("Expected columns");
  });

  it("clears legacy cached tabs and never writes cache unless pub_meta.status is OK", async () => {
    const storage = installStorage();
    storage.setItem("egri-dashboard-cache-v2:live", '{"savedAt":1,"rows":{"incidents":[]}}');
    storage.setItem("egri-dashboard-cache-v2:sample", '{"savedAt":1,"rows":{"incidents":[]}}');
    expect(loadCachedDataset("live")).toBeNull();
    expect(storage.getItem("egri-dashboard-cache-v2:live")).toBeNull();
    expect(storage.getItem("egri-dashboard-cache-v2:sample")).toBeNull();

    installValidFetch("FAILED");
    const paused = await loadDataset("live");
    expect(paused.coreError).toBeNull();
    expect(paused.tabs.meta?.error).toBeNull();
    expect(storage.getItem("egri-dashboard-cache-v3:live")).toBeNull();
    expect(loadCachedDataset("live")).toBeNull();

    installValidFetch("OK");
    const loaded = await loadDataset("live");
    expect(loaded.coreError).toBeNull();
    expect(loaded.tabs.meta?.error).toBeNull();
    expect(storage.getItem("egri-dashboard-cache-v3:live")).not.toBeNull();
    expect(loadCachedDataset("live")).not.toBeNull();
  });

  it("falls back to the last valid pub_meta cache when a refresh fails", async () => {
    installStorage();
    installValidFetch("OK");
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
  });
});
