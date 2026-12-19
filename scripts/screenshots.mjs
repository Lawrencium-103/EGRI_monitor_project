/**
 * Captures every page in sample mode at desktop (1440) and phone (390) widths.
 * Starts its own Vite dev server, saves full-page PNGs to screenshots/, and
 * fails if a page logs an uncaught error or horizontal overflow appears.
 *
 * Run: npm run screenshots
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "screenshots");
const PORT = 4174;
const BASE = `http://127.0.0.1:${PORT}`;

const ROUTES = [
  ["overview", "/overview"],
  ["states", "/states"],
  ["states-delta", "/states/Delta"],
  ["patterns", "/patterns"],
  ["trends", "/trends"],
  ["media", "/media"],
  ["method", "/method"],
];
const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
];

function installedChromium() {
  const expected = chromium.executablePath();
  if (fs.existsSync(expected)) return undefined;
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), "AppData", "Local", "ms-playwright");
  if (!fs.existsSync(cache)) return undefined;
  const candidates = fs
    .readdirSync(cache)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort()
    .reverse()
    .flatMap((name) => [
      path.join(cache, name, "chrome-win64", "chrome.exe"),
      path.join(cache, name, "chrome-win", "chrome.exe"),
      path.join(cache, name, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
      path.join(cache, name, "chrome-linux", "chrome"),
    ])
    .filter((candidate) => fs.existsSync(candidate));
  return candidates[0];
}

async function waitForServer(url, timeoutMs = 45_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Vite did not start at ${url} within ${Math.round(timeoutMs / 1000)}s`);
}

fs.mkdirSync(OUT, { recursive: true });
const viteBin = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const server = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
  cwd: ROOT,
  env: { ...process.env, VITE_DATA_SOURCE: "sample" },
  stdio: "ignore",
});

let browser;
try {
  await waitForServer(BASE);
  const executablePath = installedChromium();
  browser = await chromium.launch(executablePath ? { executablePath } : {});
  let failed = false;

  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`console: ${message.text()}`);
    });

    for (const [name, route] of ROUTES) {
      errors.length = 0;
      await page.goto(`${BASE}/?source=sample#${route}`, { waitUntil: "networkidle" });
      await page.waitForSelector("main#main-content .page-heading", { timeout: 15_000 });
      if (route !== "/method") {
        await page.waitForFunction(() => document.querySelectorAll(".chart-card canvas, .chart-card svg").length > 0, {
          timeout: 15_000,
        });
      }
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(900);
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      await page.screenshot({
        path: path.join(OUT, `${name}-${viewport.name}.png`),
        fullPage: true,
        animations: "disabled",
      });
      if (overflow.scrollWidth > overflow.innerWidth) {
        errors.push(`horizontal overflow: ${overflow.scrollWidth}px > ${overflow.innerWidth}px`);
      }
      console.log(
        `${name}-${viewport.name}.png ${overflow.scrollWidth <= overflow.innerWidth ? "ok" : "OVERFLOW"}${errors.length ? ` (${errors.length} error${errors.length > 1 ? "s" : ""})` : ""}`,
      );
      if (errors.length) {
        failed = true;
        for (const error of errors) console.error(`  [${name} ${viewport.name}] ${error}`);
      }
    }
    await context.close();
  }

  if (failed) throw new Error("One or more screenshot pages reported errors or overflow.");
} finally {
  await browser?.close();
  server.kill();
}
