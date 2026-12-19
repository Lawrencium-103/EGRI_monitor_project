/**
 * Runs the real Google Sheets (gviz) adapter once against the public sheet
 * and reports which of the 18 public dashboard tabs validate against their
 * schemas. Raw workbook tabs are never loaded or accepted.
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
  const { TABS, parseTab } = schema;
  const { GvizAdapter } = adapters;
  const { CONFIG } = config;

  console.log(`Live sheet: ${CONFIG.sheetId}`);
  console.log(`Public dashboard tabs: ${TABS.length}\n`);

  const rawTabs = await new GvizAdapter().fetchAll(TABS);
  let loaded = 0;
  let failed = 0;

  for (const tab of TABS) {
    const raw = rawTabs.get(tab.key);
    if (!raw) {
      failed += 1;
      console.log(`MISSING  ${tab.name}: no adapter result`);
      continue;
    }
    if (raw.error) {
      failed += 1;
      console.log(`FAILED   ${tab.name}: ${raw.error}`);
      continue;
    }
    if (!raw.header) {
      failed += 1;
      console.log(`EMPTY    ${tab.name}: no header row`);
      continue;
    }
    const parsed = parseTab(tab, raw.header, raw.rows ?? []);
    if (parsed.error) {
      failed += 1;
      console.log(`REJECTED ${tab.name}: ${parsed.error}`);
      console.log(`         received: ${raw.header.map((value) => String(value)).join(", ")}`);
      console.log(`         expected: ${Object.keys(tab.columns).join(", ")}`);
      continue;
    }
    loaded += 1;
    const warning = parsed.warnings.length ? ` (${parsed.warnings.join("; ")})` : "";
    console.log(`OK       ${tab.name}: ${parsed.rows.length} row${parsed.rows.length === 1 ? "" : "s"}${warning}`);
  }

  console.log(`\nSummary: ${loaded} of ${TABS.length} public tabs valid, ${failed} rejected/missing.`);
  if (failed > 0) {
    exitCode = 1;
    console.log(
      "The live sheet does not yet provide the 18 public dashboard tabs. Live mode shows Data not available yet; see README.md.",
    );
  }
} catch (error) {
  exitCode = 1;
  console.error("Live check could not run:", error instanceof Error ? error.message : error);
} finally {
  await server.close();
}

process.exitCode = exitCode;
