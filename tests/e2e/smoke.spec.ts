import { test, expect, type Page } from "@playwright/test";

const ROUTES = [
  { route: "/overview", heading: "National overview", title: "National overview" },
  { route: "/states", heading: "States and local government areas", title: "States and LGAs" },
  { route: "/states/Delta", heading: "States and local government areas", title: "States and LGAs" },
  { route: "/patterns", heading: "Patterns", title: "Patterns" },
  { route: "/trends", heading: "Trends", title: "Trends" },
  { route: "/media", heading: "Media and narratives", title: "Media and narratives" },
  { route: "/method", heading: "Bulletins and method", title: "Bulletins and method" },
];

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function open(page: Page, route: string): Promise<void> {
  await page.goto(`/?source=sample#${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("main#main-content .page-heading");
}

async function kpiIncidents(page: Page): Promise<string> {
  return (await page.getByTestId("kpi-verified-incidents").locator(".kpi-value").innerText()).trim();
}

async function expectIncidents(page: Page, value: string): Promise<void> {
  await expect(page.getByTestId("kpi-verified-incidents").locator(".kpi-value")).toHaveText(value);
}

const PUBLIC_TABS = [
  "pub_meta",
  "Election Data",
  "dim_states",
  "agg_kpis",
  "agg_state",
  "agg_lga",
  "agg_weekly",
  "agg_category_month",
  "agg_zone_category",
  "pub_state_risk_history",
  "pub_bulletins",
  "txt_headlines",
  "txt_terms",
  "txt_themes_weekly",
  "txt_outlet_themes",
  "ref_themes",
  "hist_kpis_daily",
  "hist_state_daily",
];

test.describe("sample-mode smoke tests", () => {
  test("every route loads without console errors", async ({ page }) => {
    const errors = collectErrors(page);
    for (const item of ROUTES) {
      await open(page, item.route);
      await expect(page.locator(".page-title")).toHaveText(item.heading);
      await expect(page.getByTestId("status-pill")).toHaveText("Sample data");
      await expect(page).toHaveTitle(new RegExp(`${item.title}.*EGRI Election Security Monitor`));
      if (item.route !== "/method") {
        await expect(page.locator(".chart-card canvas").first()).toBeVisible();
      }
      await page.waitForTimeout(150);
    }
    expect(errors).toEqual([]);
  });

  test("live mode shows Data not available yet for a mismatched sheet instead of unverified figures", async ({ page }) => {
    await page.route("https://docs.google.com/spreadsheets/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/csv",
        headers: { "access-control-allow-origin": "*" },
        body: "incident_ref,state,lga\nEG-001,Abia,Aba",
      });
    });
    await page.goto("/?source=live#/overview", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".gate-title")).toHaveText("Data not available yet");
    await expect(page.locator(".gate-text")).toContainText("pub_meta");
    await expect(page.locator(".gate-text")).toContainText("No charts or numbers");
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(page.locator(".header-updated")).toHaveCount(0);
    await expect(page.locator(".site-header")).toHaveCount(0);
    await expect(page.locator(".filter-bar")).toHaveCount(0);
    await expect(page.locator("main#main-content")).toHaveCount(0);
    await expect(page.locator(".chart-card, .kpi-card")).toHaveCount(0);
  });

  test("live mode against the current sheet shows Data not available yet and keeps raw rows out of app state", async ({ page }) => {
    const errors = collectErrors(page);
    const requestedSheets: string[] = [];
    page.on("request", (request) => {
      if (!request.url().includes("docs.google.com/spreadsheets")) return;
      const url = new URL(request.url());
      if (url.pathname.includes("/gviz/")) {
        const sheet = url.searchParams.get("sheet");
        if (sheet) requestedSheets.push(sheet);
      }
    });
    await page.addInitScript(() => {
      localStorage.setItem(
        "egri-dashboard-cache-v2:live",
        JSON.stringify({ savedAt: Number(new Date()), rows: { incidents: [{ incident_ref: "OLD" }] } }),
      );
    });

    await page.goto("/?source=live#/overview", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".gate-title")).toHaveText("Data not available yet");
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect(page.locator(".header-updated")).toHaveCount(0);
    await expect(page.locator(".site-header")).toHaveCount(0);
    await expect(page.locator(".filter-bar")).toHaveCount(0);
    await expect(page.locator("main#main-content")).toHaveCount(0);
    await expect(page.locator(".chart-card, .kpi-card")).toHaveCount(0);

    expect([...new Set(requestedSheets)].sort()).toEqual([...PUBLIC_TABS].sort());
    for (const rawTab of ["Incidents", "External Items", "Daily Briefs", "Cleaned Data"]) {
      expect(requestedSheets).not.toContain(rawTab);
    }
    expect(await page.evaluate(() => localStorage.getItem("egri-dashboard-cache-v2:live"))).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem("egri-dashboard-cache-v3:live"))).toBeNull();
    expect(errors).toEqual([]);
  });

  test("each filter changes the KPI figures and writes shareable URL state", async ({ page }) => {
    await open(page, "/overview");
    await expect(page.locator(".kpi-grid")).toBeVisible();
    const baseline = await kpiIncidents(page);
    expect(baseline).toBe("32");

    const period = page.getByLabel("Period", { exact: true });
    await period.selectOption("7d");
    await expect.poll(() => kpiIncidents(page)).not.toBe(baseline);
    expect(page.url()).toContain("period=7d");
    await page.getByRole("button", { name: "Reset" }).click();
    await expectIncidents(page, baseline);

    const geography = page.getByLabel("Geography", { exact: true });
    await geography.selectOption("zone:South-South");
    await expect.poll(() => kpiIncidents(page)).not.toBe(baseline);
    expect(page.url()).toContain("zone=South-South");
    await page.getByRole("button", { name: "Reset" }).click();
    await expectIncidents(page, baseline);

    const category = page.getByLabel("Category", { exact: true });
    await category.selectOption("Violence");
    await expect.poll(() => kpiIncidents(page)).not.toBe(baseline);
    expect(page.url()).toContain("cat=Violence");
    await page.getByRole("button", { name: "Reset" }).click();
    await expectIncidents(page, baseline);

    const status = page.getByLabel("Status", { exact: true });
    await status.selectOption("confirmed");
    await expect.poll(() => kpiIncidents(page)).not.toBe(baseline);
    expect(page.url()).toContain("status=confirmed");
    await page.getByRole("button", { name: "Reset" }).click();
    await expectIncidents(page, baseline);

    await period.selectOption("custom");
    await expect(page.getByLabel("From", { exact: true })).toBeVisible();
    await page.getByLabel("From", { exact: true }).fill("2026-12-10");
    await expect.poll(() => kpiIncidents(page)).not.toBe(baseline);
    expect(page.url()).toContain("period=custom");
    expect(page.url()).toContain("from=2026-12-10");
    await page.getByRole("button", { name: "Reset" }).click();
    await expectIncidents(page, baseline);
  });

  test("media headlines and word cloud update when filters change", async ({ page }) => {
    await open(page, "/media");
    await expect(page.locator(".headline-item").first()).toBeVisible();
    const allCount = await page.locator(".headline-item").count();
    expect(allCount).toBeGreaterThan(0);
    const allTitles = await page.locator(".headline-title").allInnerTexts();

    await page.getByLabel("Geography", { exact: true }).selectOption("state:Delta");
    await expect(page.locator(".page-sub")).toContainText("Last 30 days");
    expect(page.url()).toContain("state=Delta");
    await expect
      .poll(async () => (await page.locator(".headline-title").allInnerTexts()).join("|"))
      .not.toBe(allTitles.join("|"));
    const deltaTitles = await page.locator(".headline-title").allInnerTexts();
    expect(deltaTitles.length).toBeLessThanOrEqual(allCount);
    await expect(page.locator(".table-toggle").first()).toBeVisible();
  });

  test("clicking a state on the map drills down to its LGA boundaries", async ({ page }) => {
    await open(page, "/states");
    const map = page.getByTestId("states-national-map");
    const canvas = map.locator("canvas").first();
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(600);

    const container = map.locator(".echart");
    const pixel = await container.evaluate((element) => {
      const chart = (element as unknown as { __egriChart?: any }).__egriChart;
      if (!chart) return null;
      const bySeries = chart.convertToPixel({ seriesIndex: 0 }, [5.9, 5.6]);
      if (Array.isArray(bySeries) && Number.isFinite(bySeries[0]) && Number.isFinite(bySeries[1])) return bySeries;
      const byGeo = chart.convertToPixel({ geoIndex: 0 }, [5.9, 5.6]);
      return Array.isArray(byGeo) ? byGeo : null;
    });
    const box = await container.boundingBox();
    expect(pixel).not.toBeNull();
    expect(box).not.toBeNull();
    await page.mouse.click((box?.x ?? 0) + Number(pixel?.[0]), (box?.y ?? 0) + Number(pixel?.[1]));

    await expect(page).toHaveURL(/#\/states\/Delta/);
    const panel = page.getByTestId("state-panel");
    await expect(panel.locator(".state-name")).toHaveText("Delta");
    await expect(panel.locator(".risk-pill")).toHaveText("High");
    await expect(panel).toContainText("25 LGAs");
    const lgaMap = page.getByTestId("lga-map");
    await expect(lgaMap.locator("canvas").first()).toBeVisible();
    await expect(lgaMap.locator(".lga-caption")).toHaveText("Verified incidents since 1 Jul");
    await expect(panel).toContainText("8 of 25");
  });

  test("map measure toggles and View as table toggles work", async ({ page }) => {
    await open(page, "/states");
    await expect(page.getByTestId("states-national-map").locator("canvas").first()).toBeVisible();
    const mapCard = page.getByTestId("states-national-map");
    await expect(mapCard.locator(".card-sub")).toContainText("Risk level by state");

    await page.getByRole("button", { name: /^Incidents, 30 days$/ }).click();
    await expect(mapCard.locator(".card-sub")).toContainText("Verified incidents by state · Last 30 days");
    await page.getByRole("button", { name: "Confirmed deaths", exact: true }).click();
    await expect(mapCard.locator(".card-sub")).toContainText("Confirmed deaths by state · Last 30 days");

    await mapCard.getByRole("button", { name: "View as table" }).click();
    await expect(mapCard.locator("table.data-table")).toBeVisible();
    await expect(mapCard.locator("table.data-table thead")).toContainText("Last 30 days incidents");
    await expect(mapCard.locator("table.data-table thead")).toContainText("Last 30 days deaths");
    await mapCard.getByRole("button", { name: "View as chart" }).click();
    await expect(mapCard.locator("canvas").first()).toBeVisible();

    await open(page, "/overview");
    const weekly = page.locator(".overview-weekly");
    await expect(weekly.locator("canvas").first()).toBeVisible();
    await weekly.getByRole("button", { name: "View as table" }).click();
    await expect(weekly.locator("table.data-table")).toBeVisible();
    await expect(weekly.locator("table.data-table thead")).toContainText("Week starting");
    await weekly.getByRole("button", { name: "View as chart" }).click();
    await expect(weekly.locator("canvas").first()).toBeVisible();
  });

  test("no horizontal overflow at 360, 390, 768, 1024, 1280, 1440, 1920 and 2560", async ({ page }) => {
    test.setTimeout(240_000);
    for (const width of [360, 390, 768, 1024, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      for (const item of ROUTES) {
        await open(page, item.route);
        if (item.route !== "/method") {
          await expect(page.locator(".chart-card canvas").first()).toBeVisible();
        }
        await page.waitForTimeout(120);
        const audit = await page.evaluate(() => {
          const viewport = window.innerWidth;
          const allowed = ".table-scroll, .tabs-inner";
          const offenders: string[] = [];
          for (const element of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
            if (element.closest(allowed) || element.closest(".sr-only") || element.classList.contains("sr-only")) continue;
            const style = getComputedStyle(element);
            if (style.display === "none" || style.visibility === "hidden" || style.position === "fixed") continue;
            const rect = element.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            if (rect.right > viewport + 1 || rect.left < -1) {
              offenders.push(`${element.tagName.toLowerCase()}.${element.className || "(no class)"} [${Math.round(rect.left)}..${Math.round(rect.right)}]`);
              if (offenders.length >= 4) break;
            }
          }
          return {
            viewport,
            docWidth: document.documentElement.scrollWidth,
            bodyWidth: document.body.scrollWidth,
            offenders,
          };
        });
        expect(audit.docWidth, `${item.route} at ${width}px document overflow`).toBeLessThanOrEqual(audit.viewport);
        expect(audit.bodyWidth, `${item.route} at ${width}px body overflow`).toBeLessThanOrEqual(audit.viewport);
        expect(audit.offenders, `${item.route} at ${width}px element overflow`).toEqual([]);
      }
    }
  });
});
