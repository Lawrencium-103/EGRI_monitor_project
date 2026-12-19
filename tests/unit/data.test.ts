import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCsv, SheetsApiAdapter, type RawTab } from "../../src/data/adapters";
import { coerceNumber, parseTab, TABS, type TabSpec } from "../../src/data/schema";

const customTab: TabSpec = {
  key: "incidents",
  name: "Custom tab",
  file: "custom.csv",
  columns: {
    incident_id: "string",
    date_lagos: "date",
    deaths: "integer",
    injuries: "number",
    notes: "string",
  },
  required: ["incident_id", "date_lagos", "deaths"],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CSV parsing and type coercion", () => {
  it("parses quoted commas and blank lines, then coerces by schema", () => {
    const csv = [
      "incident_id,date_lagos,deaths,injuries,ignored,notes",
      'INC-1,2026-12-18,"1,234","6.5",x,"Rally, with comma"',
      "INC-2,18 Dec 2026,2,3,y,",
      ",,,,",
      "INC-3,12/18/2026,0,0,z,ok",
    ].join("\n");
    const raw = parseCsv(csv);
    expect(raw.error).toBeUndefined();
    expect(raw.header).toEqual(["incident_id", "date_lagos", "deaths", "injuries", "ignored", "notes"]);

    const parsed = parseTab(customTab, raw.header, raw.rows ?? []);
    expect(parsed.error).toBeNull();
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0]).toEqual({
      incident_id: "INC-1",
      date_lagos: "2026-12-18",
      deaths: 1234,
      injuries: 6.5,
      notes: "Rally, with comma",
    });
    expect("ignored" in (parsed.rows[0] as object)).toBe(false);
    expect(parsed.rows[1]?.date_lagos).toBe("2026-12-18");
    expect(parsed.rows[2]?.date_lagos).toBe("2026-12-18");
    expect(parsed.warnings).toEqual([]);
  });

  it("coerces Google Sheets serial dates and API numeric values without timezone shifts", () => {
    const parsed = parseTab(
      customTab,
      ["incident_id", "date_lagos", "deaths", "injuries"],
      [["INC-9", 46374, 12, 0]],
    );
    expect(parsed.error).toBeNull();
    expect(parsed.rows[0]).toEqual({ incident_id: "INC-9", date_lagos: "2026-12-18", deaths: 12, injuries: 0, notes: "" });
  });

  it("rounds integer fields and leaves unreadable dates blank with a warning", () => {
    const parsed = parseTab(
      customTab,
      ["incident_id", "date_lagos", "deaths", "injuries"],
      [
        ["INC-1", "not-a-date", "2.6", "not-a-number"],
        [],
      ],
    );
    expect(parsed.error).toBeNull();
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]).toMatchObject({ date_lagos: "", deaths: 3, injuries: 0 });
    expect(parsed.warnings[0]).toContain("1 unreadable date");
  });

  it("rejects a tab with missing required columns but not missing optional ones", () => {
    const parsed = parseTab(customTab, ["incident_id", "date_lagos"], [["INC-1", "2026-12-18"]]);
    expect(parsed.rows).toEqual([]);
    expect(parsed.error).toContain("missing required column");
    expect(parsed.error).toContain("deaths");
  });

  it("turns empty or malformed CSV into an error without throwing", () => {
    expect(parseCsv("").header).toBeUndefined();
    const bad = parseCsv('a,b\n"unterminated,2');
    expect(bad.error).toContain("CSV parse error");
  });

  it("handles comma numbers and blanks in coerceNumber", () => {
    expect(coerceNumber("1,234.5")).toBe(1234.5);
    expect(coerceNumber("")).toBe(0);
    expect(coerceNumber("abc")).toBe(0);
    expect(coerceNumber(Number.NaN)).toBe(0);
  });

  it("rejects the raw Incidents header for every public tab name", () => {
    const incidentsHeader = [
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
    for (const tab of TABS) {
      const parsed = parseTab(tab, incidentsHeader, [["EGRI-1", "Delta", "Oshimili South", "Other", "Confirmed"]]);
      expect(parsed.error, tab.name).not.toBeNull();
      expect(parsed.rows, tab.name).toEqual([]);
      expect(parsed.error, tab.name).toContain("raw workbook header");
    }
  });
});

describe("Sheets API adapter", () => {
  it("requests a single batchGet and maps valueRanges back to tabs", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          valueRanges: [
            { range: "pub_meta!A:Z", values: [["key", "value"], ["status", "OK"]] },
            { range: "Custom tab!A:Z", values: [["incident_id", "date_lagos", "deaths"], ["INC-1", 46374, "4"]] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const tabs: TabSpec[] = [
      { key: "meta", name: "pub_meta", file: "pub_meta.csv", columns: { key: "string", value: "string" }, required: [] },
      customTab,
    ];
    const result = await new SheetsApiAdapter().fetchAll(tabs);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = new URL(String((fetchMock.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toContain("/values:batchGet");
    expect(url.searchParams.get("valueRenderOption")).toBe("UNFORMATTED_VALUE");
    expect(url.searchParams.get("dateTimeRenderOption")).toBe("FORMATTED_STRING");
    expect(url.searchParams.getAll("ranges")).toEqual(["'pub_meta'!A:Z", "'Custom tab'!A:Z"]);

    const meta = result.get("meta") as RawTab;
    expect(meta.header).toEqual(["key", "value"]);
    const incidents = result.get("incidents") as RawTab;
    const parsed = parseTab(customTab, incidents.header, incidents.rows ?? []);
    expect(parsed.rows[0]).toMatchObject({ incident_id: "INC-1", date_lagos: "2026-12-18", deaths: 4 });
  });

  it("marks missing ranges and API failures as per-tab errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ valueRanges: [] }), { status: 200, headers: { "Content-Type": "application/json" } }),
      ),
    );
    const tabs: TabSpec[] = [
      { key: "meta", name: "pub_meta", file: "pub_meta.csv", columns: { key: "string", value: "string" }, required: [] },
    ];
    const missing = await new SheetsApiAdapter().fetchAll(tabs);
    expect(missing.get("meta")?.error).toContain("missing from the sheet response");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { message: "API key not valid" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const failed = await new SheetsApiAdapter().fetchAll(tabs);
    expect(failed.get("meta")?.error).toBe("API key not valid");
  });
});
