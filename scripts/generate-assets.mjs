/**
 * Generates brand and sharing assets:
 * - public/brand/logo.svg (placeholder EGRI roundel, replace with the real logo)
 * - public/favicon.svg
 * - public/CNAME
 * - public/og.png (1200x630 static share image)
 *
 * Run: npm run assets
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const BRAND = path.join(PUBLIC, "brand");

fs.mkdirSync(BRAND, { recursive: true });

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" role="img" aria-label="EGRI">
  <circle cx="40" cy="40" r="37.5" fill="#182C5B" stroke="#E9C46A" stroke-width="1.5"/>
  <circle cx="40" cy="40" r="33.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
  <text x="40" y="45.2" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="0.7" fill="#FFFFFF">EGRI</text>
</svg>
`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#1F3A76"/>
  <circle cx="32" cy="32" r="25" fill="#182C5B" stroke="#E9C46A" stroke-width="2"/>
  <text x="32" y="37.4" text-anchor="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="0.3" fill="#FFFFFF">EGRI</text>
</svg>
`;

fs.writeFileSync(path.join(BRAND, "logo.svg"), logo, "utf8");
fs.writeFileSync(path.join(PUBLIC, "favicon.svg"), favicon, "utf8");
fs.writeFileSync(path.join(PUBLIC, "CNAME"), "dashboard.egrinstiute.org\n", "utf8");

const ogHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body {
    background: #1F3A76;
    color: #FFFFFF;
    font-family: "Inter", "Segoe UI", Arial, sans-serif;
    position: relative;
  }
  .rule { height: 6px; background: #E9C46A; }
  .wrap { padding: 64px 78px 58px; height: 624px; display: flex; flex-direction: column; justify-content: space-between; position: relative; z-index: 2; }
  .mark { display: flex; align-items: center; gap: 20px; }
  .mark svg { width: 74px; height: 74px; display: block; }
  .org { font-size: 15px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: #E9C46A; line-height: 1.5; }
  .org span { display: block; color: rgba(255,255,255,0.62); font-size: 12px; letter-spacing: 2.4px; margin-top: 2px; }
  h1 { font-family: "Playfair Display", Georgia, "Times New Roman", serif; font-weight: 600; font-size: 88px; line-height: 1.03; letter-spacing: -1.5px; max-width: 990px; }
  .bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; }
  .tag { font-size: 22px; line-height: 1.45; color: rgba(255,255,255,0.82); max-width: 730px; }
  .site { font-size: 17px; font-weight: 600; color: #E9C46A; white-space: nowrap; padding-bottom: 3px; }
  .rings { position: absolute; right: -140px; bottom: -190px; width: 560px; height: 560px; border-radius: 50%; border: 1px solid rgba(233,196,106,0.22); z-index: 1; }
  .rings::before { content: ""; position: absolute; inset: 58px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.12); }
  .rings::after { content: ""; position: absolute; inset: 122px; border-radius: 50%; border: 1px solid rgba(233,196,106,0.16); }
  .glow { position: absolute; right: 100px; top: -170px; width: 460px; height: 460px; border-radius: 50%; background: radial-gradient(circle, rgba(77,105,168,0.55) 0%, rgba(31,58,118,0) 68%); z-index: 1; }
</style>
</head>
<body>
  <div class="rule"></div>
  <div class="glow"></div>
  <div class="rings"></div>
  <div class="wrap">
    <div class="mark">
      ${logo.replace('role="img" aria-label="EGRI"', 'aria-hidden="true"')}
      <div class="org">Effective Governance Research Institute<span>Kaduna, Nigeria</span></div>
    </div>
    <h1>EGRI Election<br>Security Monitor</h1>
    <div class="bottom">
      <p class="tag">Verified election-security incidents, risk by state and LGA, trends and media narratives for Nigeria's 2027 elections.</p>
      <p class="site">dashboard.egrinstiute.org</p>
    </div>
  </div>
</body>
</html>`;

const executablePath = installedChromium();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(ogHtml, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(PUBLIC, "og.png"), type: "png" });
} finally {
  await browser.close();
}

console.log("Generated public/brand/logo.svg, public/favicon.svg, public/CNAME, public/og.png");
