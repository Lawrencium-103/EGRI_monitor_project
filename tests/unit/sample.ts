import fs from "node:fs";
import path from "node:path";
import { parseCsv, type RawTab } from "../../src/data/adapters";
import {
  DICTIONARY_TAB,
  TABS,
  parseDictionary,
  parsePubMeta,
  validateTab,
  type Row,
  type TabKey,
} from "../../src/data/schema";

export function loadSampleTabs(): Partial<Record<TabKey, Row[]>> {
  const raw = new Map<TabKey, RawTab>();
  for (const tab of TABS) {
    const text = fs.readFileSync(path.join(process.cwd(), "public", "sample", tab.file), "utf8");
    const parsed = parseCsv(text);
    if (parsed.error || !parsed.header) throw new Error(`${tab.name}: ${parsed.error ?? "missing header"}`);
    raw.set(tab.key, parsed);
  }
  const metaParsed = parsePubMeta(raw.get("meta"));
  if (metaParsed.error) throw new Error(`pub_meta: ${metaParsed.error}`);
  const dictionaryParsed = parseDictionary(
    raw.get(DICTIONARY_TAB.key) ?? { error: "missing dictionary" },
    metaParsed.rowCounts.dictionary?.value,
  );
  if (dictionaryParsed.error) throw new Error(`DICTIONARY: ${dictionaryParsed.error}`);
  const result: Partial<Record<TabKey, Row[]>> = {};
  for (const tab of TABS) {
    const expected = tab.key === "readme" ? undefined : metaParsed.rowCounts[tab.key]?.value;
    const parsed = validateTab(tab, raw.get(tab.key), dictionaryParsed.dictionary, expected);
    if (parsed.error) throw new Error(`${tab.name}: ${parsed.error}`);
    result[tab.key] = parsed.rows;
  }
  return result;
}
