import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices, chromium } from "@playwright/test";

function installedChromium(): string | undefined {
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

const executablePath = installedChromium();

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 60_000,
    env: { ...process.env, VITE_DATA_SOURCE: "sample" },
  },
});
