import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ExportAdapter,
  GvizAdapter,
  LiveAdapter,
  SheetsApiAdapter,
  parseCsv,
  type RawTab,
} from "../../src/data/adapters";
import {
  META_TAB,
  TAB_BY_KEY,
  TABS,
  isStrictIsoDate,
  parseDictionary,
  parsePubMeta,
  validateTab,
  type Dictionary,
  type DictionaryColumn,
  type Row,
  type TabSpec,
} from "../../src/data/schema";

const customTab: TabSpec = {
  key: "incidents",
  name: "Custom tab",
  gid: 9999,
  file: "custom.csv",
};

function column(
  columnName: string,
  kind: DictionaryColumn["kind"],
  opts: Partial<DictionaryColumn> = {},
): DictionaryColumn {
  return {
    tab: customTab.name,
    column: columnName,
    meaning: opts.meaning ?? `${columnName} column`,
    typeRaw: opts.typeRaw ?? kind,
    kind,
    enumRef: opts.enumRef,
    enumValues: opts.enumValues,
    nullable: opts.nullable ?? false,
    blankAsZero: opts.blankAsZero ?? false,
    key: opts.key ?? false,
    example: opts.example ?? null,
  };
}

function dictionaryFor(columns: DictionaryColumn[]): Dictionary {
  return new Map([[customTab.name, columns]]);
}

function metaRows(overrides: Record<string, string | null> = {}): Row[] {
  const base: [string, string][] = [
    ["status", "OK"],
    ["run_started_lagos", "2026-12-20 06:50"],
    ["run_finished_lagos", "2026-12-20 06:53"],
    ["data_version", "20261220-0650"],
    ["verified_incidents", "1"],
    ["last_news_collected_lagos", "2026-12-19 16:13"],
    ["minutes_since_last_news", "876"],
    ["notes", "ok"],
    ["schema_version", "6.0"],
    ["spec_version", "v6"],
    ["last_ok_data_version", "20261220-0611"],
    ["checks_passed", "12 of 12"],
    ["news_feed_stale", "yes"],
    ["allow_drop", "no"],
    ["incident_series_start", "2026-06-29"],
    ["headline_window_start", "2026-09-22"],
    ["headline_data_start", "2026-12-08"],
    ["history_start", "2026-12-20"],
    ["timezone", "Africa/Lagos (UTC+1)"],
    ["source", "EGRI Election Security Monitor"],
  ];
  const rows: Row[] = base.map(([key, value]) => ({
    key,
    value: key in overrides ? (overrides[key] ?? "") : value,
  }));
  for (const tab of TABS) {
    if (tab.key === "meta") continue;
    const value = tab.key === "readme" ? 3 : tab.key === "dictionary" ? 96 : 0;
    rows.push({ key: `rows_${tab.name}`, value: String(value) });
  }
  return rows;
}

function metaRaw(rows: Row[]): RawTab {
  return { header: ["key", "value"], rows: rows.map((row) => [row.key, row.value]) };
}

function csvRaw(rows: (string | number | null)[][]): RawTab {
  const columns = [
    "incident_id",
    "date_lagos",
    "deaths",
    "injuries",
    "notes",
    "status",
    "url",
    "month",
    "as_of",
  ];
  return { header: columns, rows: rows.map((row) => row.slice()) };
}

const FULL_DICTIONARY = dictionaryFor([
  column("incident_id", "string", { key: true }),
  column("date_lagos", "date"),
  column("deaths", "integer", { meaning: "Deaths confirmed; blank counts as 0", blankAsZero: true }),
  column("injuries", "number", { nullable: true }),
  column("notes", "string", { nullable: true }),
  column("status", "enum", { enumRef: "literal", enumValues: ["Confirmed", "Resolved"] }),
  column("url", "url", { nullable: true }),
  column("month", "month"),
  column("as_of", "datetime"),
]);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CSV parsing and DICTIONARY validation", () => {
  it("parses quoted commas and blank lines", () => {
    const csv = [
      "incident_id,date_lagos,deaths,injuries,ignored,notes",
      'INC-1,2026-12-18,"1,234","6.5",x,"Rally, with comma"',
      "INC-2,2026-12-19,2,3,y,",
      ",,,,,",
    ].join("\n");
    const raw = parseCsv(csv);
    expect(raw.error).toBeUndefined();
    expect(raw.header).toEqual(["incident_id", "date_lagos", "deaths", "injuries", "ignored", "notes"]);
    expect(raw.rows).toHaveLength(2);
    expect(parseCsv("").header).toBeUndefined();
    expect(parseCsv('a,b\n"unterminated,2').error).toContain("CSV parse error");
  });

  it("rejects an HTML sign-in or access-denied page instead of CSV", () => {
    const raw = parseCsv("<!DOCTYPE html><html><body>Sign in</body></html>");
    expect(raw.error).toContain("HTML sign-in or access-denied page");
  });

  it("validates types, nullable rules, blank-counts-as-zero and key uniqueness", () => {
    const raw = csvRaw([
      [
        "INC-1",
        "2026-12-18",
        12,
        "",
        "",
        "Confirmed",
        "https://example.org/a",
        "2026-12",
        "2026-12-20 06:50",
      ],
      [
        "INC-2",
        "2026-12-19",
        "",
        6.5,
        "ok",
        "Resolved",
        "",
        "2027-01",
        "2026-12-20 07:05",
      ],
    ]);
    const parsed = validateTab(customTab, raw, FULL_DICTIONARY);
    expect(parsed.error).toBeNull();
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toEqual({
      incident_id: "INC-1",
      date_lagos: "2026-12-18",
      deaths: 12,
      injuries: null,
      notes: null,
      status: "Confirmed",
      url: "https://example.org/a",
      month: "2026-12",
      as_of: "2026-12-20 06:50",
    });
    expect(parsed.rows[1]?.deaths).toBe(0);
    expect(parsed.rows[1]?.injuries).toBe(6.5);
    expect(parsed.rows[1]?.url).toBeNull();
  });

  it("rejects type and nullability mismatches", () => {
    const base = [
      "INC-1",
      "2026-12-18",
      1,
      2,
      "note",
      "Confirmed",
      "https://example.org/a",
      "2026-12",
      "2026-12-20 06:50",
    ];
    const cases: [(string | number | null)[], string][] = [
      [[...base.slice(0, 1), "18 Dec 2026", ...base.slice(2)], "invalid date"],
      [[...base.slice(0, 2), "2.6", ...base.slice(3)], "expected integer"],
      [[...base.slice(0, 5), "Published", ...base.slice(6)], "not an allowed enum value"],
      [[...base.slice(0, 5), "", ...base.slice(6)], "blank cell in a non-nullable column"],
      [[...base.slice(0, 6), "not-a-url", ...base.slice(7)], "invalid URL"],
      [[...base.slice(0, 7), "2026-13", ...base.slice(8)], "invalid month"],
      [[...base.slice(0, 8), "2026-12-20T06:50", ...base.slice(9)], "invalid datetime"],
    ];
    for (const [row, expected] of cases) {
      const parsed = validateTab(customTab, csvRaw([row]), FULL_DICTIONARY);
      expect(parsed.error, expected).toContain(expected);
      expect(parsed.rows).toEqual([]);
    }
    expect(isStrictIsoDate("2026-02-30")).toBe(false);
    expect(isStrictIsoDate("2026-02-28")).toBe(true);
  });

  it("rejects missing or extra columns compared with DICTIONARY and row count mismatches", () => {
    const columns = FULL_DICTIONARY.get(customTab.name) ?? [];
    const missing = validateTab(
      customTab,
      { header: columns.slice(0, 3).map((c) => c.column), rows: [] },
      FULL_DICTIONARY,
    );
    expect(missing.error).toContain("does not match DICTIONARY");
    expect(missing.error).toContain("missing DICTIONARY column");

    const extraHeader = [...columns.map((c) => c.column), "unexpected"];
    const extra = validateTab(customTab, { header: extraHeader, rows: [] }, FULL_DICTIONARY);
    expect(extra.error).toContain("not in DICTIONARY: unexpected");

    const row = ["INC-1", "2026-12-18", 1, 2, "note", "Confirmed", "https://example.org/a", "2026-12", "2026-12-20 06:50"];
    const count = validateTab(customTab, csvRaw([row]), FULL_DICTIONARY, 2);
    expect(count.error).toContain("has 1 data row but pub_meta expects 2");
  });

  it("rejects duplicate key columns and raw workbook headers", () => {
    const row = ["INC-1", "2026-12-18", 1, 2, "note", "Confirmed", "https://example.org/a", "2026-12", "2026-12-20 06:50"];
    const duplicate = validateTab(customTab, csvRaw([row, row]), FULL_DICTIONARY);
    expect(duplicate.error).toContain("duplicate key");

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
      const parsed = validateTab(tab, { header: incidentsHeader, rows: [[]] }, FULL_DICTIONARY);
      expect(parsed.error, tab.name).not.toBeNull();
      expect(parsed.error, tab.name).toContain("raw workbook header");
      expect(parsed.rows, tab.name).toEqual([]);
    }
  });

  it("parses DICTIONARY rows and rejects bad types or row count mismatches", () => {
    const dictionaryHeader = ["tab", "column", "meaning", "type", "nullable", "example", "key"];
    const good = parseDictionary(
      {
        header: dictionaryHeader,
        rows: [["agg_state", "verified_30d", "Verified incidents in the last 30 days", "integer", "no", "1", "no"]],
      },
      1,
    );
    expect(good.error).toBeNull();
    expect(good.dictionary.get("agg_state")?.[0]).toMatchObject({ column: "verified_30d", kind: "integer" });

    const countMismatch = parseDictionary(
      {
        header: dictionaryHeader,
        rows: [["agg_state", "verified_30d", "Verified incidents", "integer", "no", "1", "no"]],
      },
      96,
    );
    expect(countMismatch.error).toContain("rows_DICTIONARY is 96");

    const badType = parseDictionary(
      {
        header: dictionaryHeader,
        rows: [["agg_state", "verified_30d", "Verified incidents", "whatever", "no", "1", "no"]],
      },
      1,
    );
    expect(badType.error).toContain("unknown type");

    const duplicate = parseDictionary(
      {
        header: dictionaryHeader,
        rows: [
          ["agg_state", "verified_30d", "Verified incidents", "integer", "no", "1", "no"],
          ["agg_state", "verified_30d", "Verified incidents", "integer", "no", "1", "no"],
        ],
      },
      2,
    );
    expect(duplicate.error).toContain("duplicates DICTIONARY entry");
  });
});

describe("pub_meta parsing", () => {
  it("reads schema version, status, data_version and normalised rows_<tab> counts", () => {
    const parsed = parsePubMeta(metaRaw(metaRows()));
    expect(parsed.error).toBeNull();
    expect(parsed.schemaVersion).toBe("6.0");
    expect(parsed.major).toBe(6);
    expect(parsed.status).toBe("OK");
    expect(parsed.dataVersion).toBe("20261220-0650");
    expect(parsed.rowCounts.readme).toEqual({ key: "rows_README", value: 3 });
    expect(parsed.rowCounts.incidents).toEqual({ key: "rows_Election Data", value: 0 });
    expect(parsed.rowCounts.dictionary?.value).toBe(96);
  });

  it("stops on a different schema major version", () => {
    const parsed = parsePubMeta(metaRaw(metaRows({ schema_version: "7.0" })));
    expect(parsed.error).toBe("schema_version 7.0");
    expect(parsed.major).toBe(7);
  });

  it("requires all 39 pub_meta keys and every rows_<tab> count", () => {
    const missing = metaRows().filter((row) => row.key !== "news_feed_stale");
    expect(parsePubMeta(metaRaw(missing)).error).toContain("missing required key");

    const wrongValue = metaRows().map((row) => (row.key === "rows_README" ? { ...row, value: "many" } : row));
    expect(parsePubMeta(metaRaw(wrongValue)).error).toContain("rows_README must be a non-negative integer");

    const noRowsKey = metaRows().filter((row) => row.key !== "rows_txt_headlines");
    expect(parsePubMeta(metaRaw(noRowsKey)).error).toContain("missing row count");
  });

  it("rejects missing key/value headers and invalid status enums", () => {
    expect(parsePubMeta({ header: ["incident_ref", "state"], rows: [] }).error).toContain("pub_meta");
    expect(parsePubMeta(metaRaw(metaRows({ status: "BROKEN" }))).error).toContain("status");
  });
});

describe("live adapters", () => {
  it("fetches sheet titles by gid, then uses one batchGet with quoted tab names", async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = new URL(String(input));
      if (url.pathname.includes("/values:batchGet")) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { range: "pub_meta!A:Z", values: [["key", "value"], ["status", "OK"]] },
              { range: "Custom tab!A:Z", values: [["incident_id", "date_lagos", "deaths"], ["INC-1", "2026-12-18", "4"]] },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          sheets: [
            { properties: { sheetId: 1002, title: "pub_meta" } },
            { properties: { sheetId: 9999, title: "Custom tab" } },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const adapter = new SheetsApiAdapter();
    const tabs: TabSpec[] = [META_TAB, customTab];
    const result = await adapter.fetchAll(tabs);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const metaUrl = new URL(String((fetchMock.mock.calls[0] as unknown[])[0]));
    expect(metaUrl.pathname).toContain("/v4/spreadsheets/");
    expect(metaUrl.searchParams.get("fields")).toContain("sheetId");
    const batchUrl = new URL(String((fetchMock.mock.calls[1] as unknown[])[0]));
    expect(batchUrl.pathname).toContain("/values:batchGet");
    expect(batchUrl.searchParams.get("valueRenderOption")).toBe("UNFORMATTED_VALUE");
    expect(batchUrl.searchParams.getAll("ranges")).toEqual(["'pub_meta'!A:Z", "'Custom tab'!A:Z"]);

    const customRaw = result.get("incidents") as RawTab;
    expect(customRaw.header).toEqual(["incident_id", "date_lagos", "deaths"]);
    expect(customRaw.rows?.[0]?.[2]).toBe("4");
  });

  it("marks missing sheets and API failures as per-tab errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = new URL(String(input));
        if (url.pathname.includes("/values:batchGet")) {
          return new Response(
            JSON.stringify({ valueRanges: [{ values: [["key", "value"], ["status", "OK"]] }] }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ sheets: [{ properties: { sheetId: 1002, title: "pub_meta" } }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );
    const missing = await new SheetsApiAdapter().fetchAll([META_TAB, customTab]);
    expect(missing.get("meta")?.error).toBeUndefined();
    expect(missing.get("incidents")?.error).toContain("sheet id 9999");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { message: "API key not valid" } }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    const failed = await new SheetsApiAdapter().fetchAll([META_TAB]);
    expect(failed.get("meta")?.error).toBe("API key not valid");
  });

  it("exports tabs by sheet id (gid), not by tab name", async () => {
    const fetchMock = vi.fn(async () =>
      new Response("key,value\nstatus,OK\n", { status: 200, headers: { "Content-Type": "text/csv" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await new ExportAdapter().fetchAll([TAB_BY_KEY.get("meta") as TabSpec]);
    const calledUrl = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(calledUrl).toContain("/export?format=csv&gid=1002");
    expect(calledUrl).not.toContain("sheet=");
  });

  it("falls back from export to gviz when export fails, and keeps gviz last", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes("/export?")) {
          return new Response("<!DOCTYPE html><html>Sign in</html>", { status: 200 });
        }
        return new Response("key,value\nstatus,OK\n", { status: 200, headers: { "Content-Type": "text/csv" } });
      }),
    );
    const live = new LiveAdapter([new ExportAdapter(), new GvizAdapter()]);
    const result = await live.fetchAll([TAB_BY_KEY.get("meta") as TabSpec]);
    expect(result.get("meta")?.error).toBeUndefined();
    expect(live.method).toBe("gviz");
  });
});
