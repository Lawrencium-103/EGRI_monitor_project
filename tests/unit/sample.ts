import fs from "node:fs";
import path from "node:path";
import { parseCsv } from "../../src/data/adapters";
import { parseTab, TABS, type Row, type TabKey } from "../../src/data/schema";

export function loadSampleTabs(): Partial<Record<TabKey, Row[]>> {
  const result: Partial<Record<TabKey, Row[]>> = {};
  for (const tab of TABS) {
    const text = fs.readFileSync(path.join(process.cwd(), "public", "sample", tab.file), "utf8");
    const raw = parseCsv(text);
    if (raw.error || !raw.header) throw new Error(`${tab.name}: ${raw.error ?? "missing header"}`);
    const parsed = parseTab(tab, raw.header, raw.rows ?? []);
    if (parsed.error) throw new Error(`${tab.name}: ${parsed.error}`);
    result[tab.key] = parsed.rows;
  }
  return result;
}
