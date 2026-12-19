/**
 * Downloads GRID3 Nigeria LGA boundaries, simplifies them with mapshaper and
 * writes public/geo/lgas.json and public/geo/states.json.
 *
 * Source: GRID3 Nigeria (CC BY 4.0). The site never calls GRID3 at runtime.
 *
 * Run: npm run boundaries
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mapshaper from "mapshaper";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, "scripts", ".cache");
const OUT = path.join(ROOT, "public", "geo");
const SERVICE =
  "https://services3.arcgis.com/BU6Aadhn6tbBEdyk/arcgis/rest/services/NGA_LGA_Boundaries_2/FeatureServer/0/query";
const PAGE_SIZE = 1000;
const EXPECTED_FEATURES = 774;
const MAX_LGA_BYTES = 450 * 1024;
const MAX_STATE_BYTES = 120 * 1024;

const states = JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "ng-states.json"), "utf8")).states;
const keyOf = (value) => String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
const canonicalState = new Map(states.map((s) => [keyOf(s.name), s.name]));
canonicalState.set("fct", "FCT");
canonicalState.set("federalcapitalterritory", "FCT");
canonicalState.set("abuja", "FCT");

function log(...args) {
  console.log("[boundaries]", ...args);
}

async function fetchPage(offset) {
  const params = new URLSearchParams({
    where: "1=1",
    outFields: "statename,lganame,lgacode,statecode",
    outSR: "4326",
    f: "geojson",
    resultOffset: String(offset),
    resultRecordCount: String(PAGE_SIZE),
  });
  const url = `${SERVICE}?${params.toString()}`;
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      log(`request failed (attempt ${attempt}/4):`, error.message);
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
  throw new Error(`Could not download GRID3 boundaries: ${lastError?.message ?? "unknown error"}`);
}

async function downloadAll() {
  fs.mkdirSync(CACHE, { recursive: true });
  const rawPath = path.join(CACHE, "grid3-lgas-raw.geojson");
  if (fs.existsSync(rawPath)) {
    const cached = JSON.parse(fs.readFileSync(rawPath, "utf8"));
    if (cached.features?.length === EXPECTED_FEATURES) {
      log(`using cached raw download (${cached.features.length} features)`);
      return rawPath;
    }
  }

  const features = [];
  let offset = 0;
  for (;;) {
    log(`downloading features ${offset}..${offset + PAGE_SIZE - 1}`);
    const page = await fetchPage(offset);
    if (!Array.isArray(page.features)) {
      throw new Error("GRID3 returned no GeoJSON features. Stopping instead of substituting another source.");
    }
    features.push(...page.features);
    if (page.features.length === 0) break;
    offset += page.features.length;
    if (!page.properties?.exceededTransferLimit && page.features.length < PAGE_SIZE) break;
    if (offset > 5000) throw new Error("GRID3 pagination did not terminate; refusing to write partial boundaries.");
  }

  log(`downloaded ${features.length} LGA features (expected ${EXPECTED_FEATURES})`);
  if (features.length !== EXPECTED_FEATURES) {
    throw new Error(
      `Expected ${EXPECTED_FEATURES} GRID3 LGA features but received ${features.length}. Stopping so the boundary source is not silently substituted.`,
    );
  }

  const collection = { type: "FeatureCollection", features };
  fs.writeFileSync(rawPath, JSON.stringify(collection));
  return rawPath;
}

async function runMapshaper(command) {
  await mapshaper.runCommands(command);
}

function normalizeCollection(inputPath, outputPath, kind) {
  const collection = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  const seen = new Set();
  for (const feature of collection.features) {
    const props = feature.properties ?? {};
    if (kind === "lga") {
      const rawState = props.statename ?? props.state ?? "";
      const state = canonicalState.get(keyOf(rawState)) ?? String(rawState).trim();
      if (!canonicalState.has(keyOf(rawState))) {
        log(`WARNING: unmatched state name in GRID3: "${rawState}"`);
      }
      const lga = String(props.lganame ?? props.name ?? "").trim();
      feature.properties = { name: lga, lga, state };
      const key = `${keyOf(state)}|${keyOf(lga)}`;
      if (seen.has(key)) log(`WARNING: duplicate LGA ${state}/${lga}`);
      seen.add(key);
    } else {
      const rawState = props.state ?? props.statename ?? props.name ?? "";
      const state = canonicalState.get(keyOf(rawState)) ?? String(rawState).trim();
      feature.properties = { name: state };
    }
  }
  collection.name = kind === "lga" ? "nga_lgas" : "nga_states";
  fs.writeFileSync(outputPath, JSON.stringify(collection));
  return collection.features.length;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const rawPath = await downloadAll();

  const lgaTmp = path.join(CACHE, "grid3-lgas-simplified.geojson");
  const stateTmp = path.join(CACHE, "grid3-states-simplified.geojson");
  const lgaOut = path.join(OUT, "lgas.json");
  const stateOut = path.join(OUT, "states.json");

  const lgaCandidates = [10, 8, 6, 5, 4, 3, 2];
  let lgaSize = Infinity;
  let lgaFeatures = 0;
  for (const percent of lgaCandidates) {
    log(`simplifying LGAs at ${percent}% (topology-aware, keep-shapes)`);
    await runMapshaper(
      `-i "${rawPath}" -simplify ${percent}% keep-shapes -o "${lgaTmp}" format=geojson precision=0.0001`,
    );
    lgaFeatures = normalizeCollection(lgaTmp, lgaOut, "lga");
    lgaSize = fs.statSync(lgaOut).size;
    log(`LGA output: ${lgaFeatures} features, ${(lgaSize / 1024).toFixed(0)} KB`);
    if (lgaFeatures !== EXPECTED_FEATURES) {
      throw new Error(`Simplification dropped features (${lgaFeatures}/${EXPECTED_FEATURES}). Aborting.`);
    }
    if (lgaSize <= MAX_LGA_BYTES) break;
  }
  if (lgaSize > MAX_LGA_BYTES) {
    throw new Error(`LGA boundaries are ${(lgaSize / 1024).toFixed(0)} KB, over the 450 KB budget.`);
  }

  log("dissolving LGAs by state to build the state layer");
  await runMapshaper(
    `-i "${lgaOut}" -dissolve state -o "${stateTmp}" format=geojson precision=0.0001`,
  );
  let stateFeatures = normalizeCollection(stateTmp, stateOut, "state");
  let stateSize = fs.statSync(stateOut).size;
  if (stateSize > MAX_STATE_BYTES) {
    log(`state layer is ${(stateSize / 1024).toFixed(0)} KB, simplifying further`);
    await runMapshaper(
      `-i "${stateTmp}" -simplify 40% keep-shapes -o "${stateTmp}" format=geojson precision=0.0001`,
    );
    stateFeatures = normalizeCollection(stateTmp, stateOut, "state");
    stateSize = fs.statSync(stateOut).size;
  }
  log(`state output: ${stateFeatures} features, ${(stateSize / 1024).toFixed(0)} KB`);
  if (stateFeatures !== 37) {
    throw new Error(`Expected 37 state features after dissolve, got ${stateFeatures}. Aborting.`);
  }
  if (stateSize > MAX_STATE_BYTES) {
    throw new Error(`State boundaries are ${(stateSize / 1024).toFixed(0)} KB, over the 120 KB budget.`);
  }

  log("done. Boundaries written to public/geo/");
}

main().catch((error) => {
  console.error("\n[boundaries] FAILED:", error.message);
  console.error("No substitute boundary source was used. Fix the GRID3 download and run `npm run boundaries` again.");
  process.exit(1);
});
