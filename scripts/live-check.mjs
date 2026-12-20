/**
 * Runs the live loader once against the public EGRI sheet and reports:
 * schema_version, status, data_version, rows per tab against pub_meta, and the
 * DICTIONARY validation result for every tab.
 *
 * Run: npm run live-check
 */
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

let exitCode = 0;
try {
  const schema = await server.ssrLoadModule("/src/data/schema.ts");
  const adapters = await server.ssrLoadModule("/src/data/adapters.ts");
  const config = await server.ssrLoadModule("/src/config.ts");
  const { TABS, META_TAB, parsePubMeta, parseDictionary, validateTab } = schema;
  const { createAdapter, methodOrderLabel } = adapters;
  const { CONFIG } = config;

  console.log(`Live sheet: ${CONFIG.sheetId}`);
  console.log(`Public tabs: ${TABS.length} (README + 19 data tabs including DICTIONARY)`);
  console.log(`API key configured: ${CONFIG.apiKey ? "yes" : "no"}`);
  console.log(`Method order: ${methodOrderLabel().join(" -> ")}\n`);

  const adapter = createAdapter("live");
  const { findDataVersionMismatch } = schema;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const rawMeta = await adapter.fetchAll([META_TAB]);
    const metaParsed = parsePubMeta(rawMeta.get("meta"));
    const methodUsed = adapter.method;
    console.log(`Fetch method that worked: ${methodUsed}`);
    if (Array.isArray(adapter.methodsUsed)) {
      console.log(`Methods used: ${adapter.methodsUsed.join(", ") || "(none)"}`);
    }
    console.log(`schema_version: ${metaParsed.schemaVersion || "(missing)"}`);
    console.log(`status: ${metaParsed.status || "(missing)"}`);
    console.log(`data_version: ${metaParsed.dataVersion || "(missing)"}`);

    if (metaParsed.error) {
      console.log(`\npub_meta ERROR: ${metaParsed.error}`);
      exitCode = 1;
      break;
    }
    if (metaParsed.status !== "OK") {
      console.log(`\npub_meta status is ${metaParsed.status}; live data is not rendered until status is OK.`);
      exitCode = 1;
      break;
    }
    const restTabs = TABS.filter((tab) => tab.key !== "meta");
    const rawTabs = await adapter.fetchAll(restTabs);
    rawTabs.set("meta", rawMeta.get("meta"));

    const mismatch = findDataVersionMismatch(metaParsed.dataVersion, rawTabs);
    if (mismatch && attempt === 0) {
      console.log(`\nPublished CSV data_version mismatch (${mismatch}); retrying once after 60 seconds...`);
      await new Promise((resolve) => setTimeout(resolve, 60_000));
      continue;
    }
    if (mismatch) console.log(`\nData version mismatch persisted after retry: ${mismatch}`);

    const expectedDictionaryRows = metaParsed.rowCounts.dictionary?.value;
    const dictionaryParsed = parseDictionary(
      rawTabs.get("dictionary") ?? { error: "DICTIONARY did not load" },
      expectedDictionaryRows,
    );
    console.log(
      `\nDICTIONARY validation: ${
        dictionaryParsed.error
          ? `FAILED — ${dictionaryParsed.error}`
          : `OK — ${dictionaryParsed.rows.length} entries, all types/nullable/key rules parsed`
      }`,
    );

    let loaded = 0;
    let failed = 0;
    console.log("\nTab                         Rows (actual / pub_meta)   DICTIONARY validation");
    for (const tab of TABS) {
      const expected = tab.key === "readme" ? undefined : metaParsed.rowCounts[tab.key]?.value;
      const expectedLabel =
        tab.key === "readme" || tab.key === "meta"
          ? "—"
          : expected !== undefined
            ? String(expected)
            : "missing";
      const raw = rawTabs.get(tab.key);
      const dataRowCount = Array.isArray(raw?.rows)
        ? raw.rows.filter((row) => row && row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== "")).length
        : 0;
      let error = null;
      if (dictionaryParsed.error) {
        error = `DICTIONARY invalid: ${dictionaryParsed.error}`;
      } else {
        const parsed = validateTab(tab, raw, dictionaryParsed.dictionary, expected);
        error = parsed.error;
      }
      if (error) {
        failed += 1;
        console.log(`${tab.name.padEnd(27)} ${String(dataRowCount).padStart(5)} / ${expectedLabel.padEnd(18)} FAILED — ${error}`);
      } else {
        loaded += 1;
        console.log(`${tab.name.padEnd(27)} ${String(dataRowCount).padStart(5)} / ${expectedLabel.padEnd(18)} OK`);
      }
    }
    console.log(`\nSummary: ${loaded} of ${TABS.length} public tabs valid, ${failed} failed.`);
    if (failed > 0) exitCode = 1;
    break;
  }
} catch (error) {
  exitCode = 1;
  console.error("Live check could not run:", error instanceof Error ? error.message : error);
} finally {
  await server.close();
}

process.exitCode = exitCode;
