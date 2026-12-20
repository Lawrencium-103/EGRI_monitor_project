import "echarts-wordcloud";
import { CONFIG } from "../config";
import { metaMap, tabRows } from "../data/source";
import type { Row } from "../data/schema";
import { filterHeadlines, resolvePeriod } from "../lib/filters";
import {
  countTerms,
  latestHeadlines,
  outletThemeMatrix,
  risingTerms,
  themeWeeklySeries,
} from "../lib/derive";
import { addDays, formatDay, formatDayShort, normalizeDate } from "../lib/dates";
import { COUNT_RAMP, signed, THEME_COLORS } from "../lib/format";
import { FONT, tooltipBase } from "../charts/echarts";
import { Card, ChartCard } from "../components/ChartCard";
import { ScaleLegend, ScopeBar } from "../components/ui";
import { firstTabError } from "./shared";
import type { PageProps } from "./Overview";

const MEDIA_THEMES = ["Violence", "Vote buying", "INEC", "Disinformation", "Security"];
const SPARK_COLORS: Record<string, string> = {
  Violence: "#B5422E",
  "Vote buying": "#B08A2E",
  INEC: "#1F3A76",
  Disinformation: "#4D69A8",
  Security: "#111A2E",
};

interface TermItem {
  term: string;
  theme: string;
  mentions: number;
  change?: number;
}

function termsFromAgg(rows: Row[]): TermItem[] {
  return rows
    .map((row) => ({
      term: String(row.term ?? ""),
      theme: String(row.theme ?? "Other") || "Other",
      mentions: Number(row.mentions_28d) || 0,
      change: Number(row.change ?? 0) || 0,
    }))
    .filter((row) => row.term && row.mentions > 0);
}

function outletFromAgg(rows: Row[]): {
  outlet: string;
  total: number;
  values: Record<string, number>;
}[] {
  const map = new Map<string, { outlet: string; total: number; values: Record<string, number> }>();
  for (const row of rows) {
    const outlet = String(row.outlet ?? "").trim() || "Unknown outlet";
    const entry =
      map.get(outlet) ??
      { outlet, total: 0, values: Object.fromEntries(MEDIA_THEMES.map((theme) => [theme, 0])) };
    const theme = String(row.theme ?? "").trim();
    const value = Number(row.headlines_90d) || 0;
    if (theme in entry.values) entry.values[theme] = value;
    entry.total += value;
    map.set(outlet, entry);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.outlet.localeCompare(b.outlet));
}

function themePoints(
  rows: { week_start: string; theme: string; headlines: number }[],
  themes: string[],
): { week_start: string; values: Record<string, number> }[] {
  const weeks = [...new Set(rows.map((row) => row.week_start).filter(Boolean))].sort();
  const map = new Map<string, number>();
  for (const row of rows) map.set(`${row.week_start}|${row.theme}`, (map.get(`${row.week_start}|${row.theme}`) ?? 0) + row.headlines);
  return weeks.map((week) => ({
    week_start: week,
    values: Object.fromEntries(themes.map((theme) => [theme, map.get(`${week}|${theme}`) ?? 0])),
  }));
}

function isSafeHttpUrl(value: unknown): value is string {
  const text = String(value ?? "").trim();
  if (!text) return false;
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function heatCell(value: number, max: number): { background: string; color: string } {
  if (!value) return { background: "#F5F7FA", color: "#5B6477" };
  const index = Math.min(COUNT_RAMP.length - 1, Math.floor((value / Math.max(1, max)) * COUNT_RAMP.length));
  return { background: COUNT_RAMP[index] as string, color: index >= 3 ? "#FFFFFF" : "#111A2E" };
}

function Sparkline({ values, max, theme }: { values: number[]; max: number; theme: string }) {
  const width = 220;
  const height = 58;
  const top = 6;
  const bottom = 5;
  const count = values.length;
  const points = values.map((value, index) => {
    const x = count <= 1 ? width / 2 : (index / (count - 1)) * width;
    const ratio = max > 0 ? value / max : 0;
    const y = top + (1 - ratio) * (height - top - bottom);
    return [x, y] as const;
  });
  const path = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const last = points[points.length - 1];
  return (
    <svg
      className="spark-svg"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} fill="none" stroke={SPARK_COLORS[theme] ?? "#1F3A76"} stroke-width="1.8" vector-effect="non-scaling-stroke" />
      {last ? <circle cx={last[0]} cy={last[1]} r="2.4" fill={SPARK_COLORS[theme] ?? "#1F3A76"} /> : null}
    </svg>
  );
}

export function MediaPage({ dataset, filters, asOf }: PageProps) {
  const range = resolvePeriod(filters, asOf);
  const meta = metaMap(dataset);
  const newsFeedStale = (meta.get("news_feed_stale") ?? "").trim().toLowerCase() === "yes";
  const lastNewsCollected = (meta.get("last_news_collected_lagos") ?? "").trim();
  const headlineDataStart = (meta.get("headline_data_start") ?? "").trim();
  const comparisonDate =
    headlineDataStart && /^\d{4}-\d{2}-\d{2}$/.test(headlineDataStart) ? addDays(headlineDataStart, 28) : "";
  const comparisonAvailable = comparisonDate ? asOf >= comparisonDate : true;
  const headlines = tabRows(dataset, "headlines");
  const refThemes = tabRows(dataset, "refThemes");
  const termsAgg = tabRows(dataset, "terms");
  const themesAgg = tabRows(dataset, "themesWeekly");
  const outletsAgg = tabRows(dataset, "outletThemes");

  const headlinesError = firstTabError(dataset, ["headlines"]);
  const refError = firstTabError(dataset, ["refThemes"]);
  const termsError = firstTabError(dataset, ["terms"]);
  const themesError = firstTabError(dataset, ["themesWeekly"]);
  const outletsError = firstTabError(dataset, ["outletThemes"]);

  const defaultSheet = filters.period === "30d" && filters.geography.type === "nigeria";
  const filteredHeadlines = filterHeadlines(headlines, filters, asOf);

  const cloudError = defaultSheet ? termsError : headlinesError ?? refError;
  const risingError = defaultSheet ? termsError : headlinesError ?? refError;
  const timelineError = defaultSheet ? themesError : headlinesError;
  const coverageError = defaultSheet ? outletsError : headlinesError;
  const latestError = headlinesError;

  const terms: TermItem[] = defaultSheet
    ? termsFromAgg(termsAgg)
    : countTerms(filteredHeadlines, refThemes);
  const cloudTerms = [...terms].sort((a, b) => b.mentions - a.mentions);

  const cloudOption =
    cloudTerms.length > 0
      ? {
          animation: false,
          tooltip: {
            ...tooltipBase,
            formatter: (params: any) => {
              const item = cloudTerms[params.dataIndex];
              if (!item) return "";
              return `<strong>${item.term}</strong><br/>${item.theme} · ${item.mentions} mention${item.mentions === 1 ? "" : "s"}`;
            },
          },
          series: [
            {
              type: "wordCloud",
              shape: "square",
              left: "center",
              top: "center",
              width: "100%",
              height: "100%",
              gridSize: 7,
              sizeRange: [12, 54],
              rotationRange: [0, 0],
              rotationStep: 0,
              layoutAnimation: false,
              drawOutOfBound: false,
              shrinkToFit: true,
              textStyle: {
                fontFamily: FONT,
                fontWeight: 700,
              },
              data: cloudTerms.map((item) => ({
                name: item.term,
                value: item.mentions,
                textStyle: { color: THEME_COLORS[item.theme] ?? "#5B6477" },
              })),
            },
          ],
        }
      : null;
  const cloudTable = {
    columns: ["Term", "Theme", "Mentions"],
    rows: cloudTerms.map((item) => [item.term, item.theme, item.mentions]),
  };

  const rising: TermItem[] = defaultSheet
    ? termsFromAgg(termsAgg)
        .filter((item) => (item.change ?? 0) > 0)
        .sort((a, b) => (b.change ?? 0) - (a.change ?? 0) || b.mentions - a.mentions)
    : risingTerms(filteredHeadlines, refThemes, asOf);
  const risingTop = rising.slice(0, 7);
  const risingTable = {
    columns: ["Term", "Theme", "Last 28 days", "Prior 28 days", "Change"],
    rows: risingTop.map((item) => {
      const current = item.mentions;
      const prior = Math.max(0, current - (item.change ?? 0));
      return [item.term, item.theme, current, prior, signed(item.change ?? 0)];
    }),
  };

  const timelineRows = defaultSheet
    ? themePoints(
        themesAgg.map((row) => ({
          week_start: normalizeDate(row.week_start),
          theme: String(row.theme ?? ""),
          headlines: Number(row.headlines) || 0,
        })),
        MEDIA_THEMES,
      )
    : themePoints(
        themeWeeklySeries(filteredHeadlines, range.from, asOf, MEDIA_THEMES),
        MEDIA_THEMES,
      );
  const timelineMax = Math.max(
    0,
    ...timelineRows.flatMap((row) => MEDIA_THEMES.map((theme) => row.values[theme] ?? 0)),
  );
  const timelineTotal = timelineRows.reduce(
    (sum, row) => sum + MEDIA_THEMES.reduce((inner, theme) => inner + (row.values[theme] ?? 0), 0),
    0,
  );
  const timelineTable = {
    columns: ["Week starting", ...MEDIA_THEMES],
    rows: timelineRows.map((row) => [
      formatDay(row.week_start),
      ...MEDIA_THEMES.map((theme) => row.values[theme] ?? 0),
    ]),
  };

  const outletRows = defaultSheet
    ? outletFromAgg(outletsAgg)
    : outletThemeMatrix(filteredHeadlines, MEDIA_THEMES);
  const outletMax = Math.max(
    0,
    ...outletRows.flatMap((row) => MEDIA_THEMES.map((theme) => row.values[theme] ?? 0)),
  );
  const outletGrandTotal = outletRows.reduce(
    (sum, row) => sum + MEDIA_THEMES.reduce((inner, theme) => inner + (row.values[theme] ?? 0), 0),
    0,
  );
  const outletColumnTotals = MEDIA_THEMES.map((theme) =>
    outletRows.reduce((sum, row) => sum + (row.values[theme] ?? 0), 0),
  );
  const outletSubtitle = defaultSheet ? "Last 90 days" : range.label;
  const timelineFirst = timelineRows[0]?.week_start ?? "";
  const timelineLast = timelineRows[timelineRows.length - 1]?.week_start ?? "";

  const latest = latestHeadlines(filteredHeadlines, 4);
  const currentWindow = `vs prior 4 weeks (${formatDayShort(addDays(asOf, -27))}–${formatDayShort(asOf)} vs ${formatDayShort(addDays(asOf, -55))}–${formatDayShort(addDays(asOf, -28))})`;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Media and narratives</h1>
          <p className="page-sub">
            Public news headlines only · {defaultSheet ? "last 28 days" : range.label}
          </p>
        </div>
      </div>

      {newsFeedStale && lastNewsCollected ? (
        <p className="media-stale" role="status">
          News last updated {lastNewsCollected}
        </p>
      ) : null}

      <ScopeBar
        filters={filters}
        asOf={asOf}
        periodNote={
          defaultSheet
            ? "terms use the sheet's 28-day aggregate; outlet coverage uses 90 days"
            : "applies to recomputed terms, themes and headlines"
        }
        categoryNote="not applied to media"
        statusNote="not applied to media"
      />

      <div className="media-top">
        <ChartCard
          title="What headlines talk about"
          subtitle={`Size = mentions · colour = theme · ${defaultSheet ? "last 28 days" : range.label}`}
          error={cloudError}
          option={cloudOption}
          table={cloudTable}
          height={350}
          ariaLabel="Word cloud of terms in public headlines, sized by mentions and coloured by theme"
          emptyText="No headlines in this period"
          className="media-cloud"
          chartClassName="wordcloud-chart"
          footer={
            cloudTerms.length > 0 ? (
              <>
                <ul className="inline-legend" aria-label="Theme colours">
                  {MEDIA_THEMES.map((theme) => (
                    <li key={theme}>
                      <span
                        className="legend-dot"
                        style={{ backgroundColor: THEME_COLORS[theme] ?? "#5B6477" }}
                        aria-hidden="true"
                      />
                      {theme}
                    </li>
                  ))}
                </ul>
                <p className="card-note">
                  {cloudTerms.length} matched terms from {defaultSheet ? "txt_terms" : "public headlines"} · larger font
                  means more mentions.
                </p>
              </>
            ) : null
          }
        />

        <ChartCard
          title="Rising terms"
          subtitle={
            comparisonAvailable
              ? defaultSheet
                ? "Last 28 days vs prior 28 days"
                : range.label
              : "Last 28 days · comparison pending"
          }
          error={risingError}
          table={comparisonAvailable ? risingTable : null}
          emptyText={
            comparisonAvailable
              ? "No rising terms in this period"
              : `Comparison available from ${formatDay(comparisonDate)}`
          }
          className="media-rising"
          footer={
            comparisonAvailable && risingTop.length > 0 ? (
              <p className="card-note">{currentWindow}. Table view shows term, theme and both mention counts.</p>
            ) : null
          }
        >
          {comparisonAvailable && risingTop.length > 0 ? (
            <ul className="rising-list">
              {risingTop.map((item) => (
                <li key={item.term}>
                  <span className="rising-term">
                    {item.term}
                    <span className="rising-theme">{item.theme}</span>
                  </span>
                  <span className="rising-change">
                    {signed(item.change ?? 0)}
                    <span className="rising-now">{item.mentions} now</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </ChartCard>
      </div>

      <ChartCard
        title="Themes over time"
        subtitle={`Headlines per week · shared scale 0–${timelineMax} · ${defaultSheet ? "sheet aggregate" : range.label}`}
        error={timelineError}
        table={timelineTable}
        emptyText="No headlines in this period"
        className="media-timeline"
        footer={
          timelineTotal > 0 && timelineFirst && timelineLast ? (
            <p className="card-note">
              {timelineRows.length} weeks from {formatDay(timelineFirst)} to {formatDay(timelineLast)} · every panel
              uses the same vertical scale so heights are comparable across themes.
            </p>
          ) : null
        }
      >
        {timelineTotal > 0 ? (
          <div className="spark-grid">
            {MEDIA_THEMES.map((theme) => {
              const values = timelineRows.map((row) => row.values[theme] ?? 0);
              const latestValue = values[values.length - 1] ?? 0;
              const priorValue = values[values.length - 2] ?? 0;
              const delta = latestValue - priorValue;
              return (
                <figure
                  key={theme}
                  className="theme-spark"
                  role="img"
                  aria-label={`${theme}: ${latestValue} headlines in the latest week, ${signed(delta)} vs the prior week; see View as table for weekly values`}
                >
                  <figcaption>
                    <span className="theme-name">{theme}</span>
                    <span className="theme-latest">
                      {latestValue}
                      <span className={`theme-delta ${delta > 0 ? "change-up" : delta < 0 ? "change-down" : "change-flat"}`}>
                        {signed(delta)}
                      </span>
                    </span>
                  </figcaption>
                  <Sparkline values={values} max={timelineMax} theme={theme} />
                </figure>
              );
            })}
          </div>
        ) : null}
      </ChartCard>

      <div className="media-bottom">
        <Card title="Coverage by outlet" subtitle={outletSubtitle} className="media-outlets">
          {coverageError ? (
            <p className="card-state" role="status">
              Data temporarily unavailable
            </p>
          ) : outletRows.length === 0 ? (
            <p className="inline-empty">No headlines in this period</p>
          ) : (
            <>
              <div className="table-scroll heat-wrap">
                <table className="heat-table outlet-table">
                  <caption className="sr-only">Headlines by outlet and theme, {outletSubtitle}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Outlet</th>
                      {MEDIA_THEMES.map((theme) => (
                        <th key={theme} scope="col">
                          {theme}
                        </th>
                      ))}
                      <th scope="col" className="heat-total">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {outletRows.map((row) => {
                      const rowTotal = MEDIA_THEMES.reduce((sum, theme) => sum + (row.values[theme] ?? 0), 0);
                      return (
                        <tr key={row.outlet}>
                          <th scope="row">{row.outlet}</th>
                          {MEDIA_THEMES.map((theme) => {
                            const value = row.values[theme] ?? 0;
                            const style = heatCell(value, outletMax);
                            return (
                              <td key={theme} style={{ backgroundColor: style.background, color: style.color }}>
                                {value}
                              </td>
                            );
                          })}
                          <td className="heat-total">{rowTotal}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">All outlets</th>
                      {outletColumnTotals.map((total, index) => (
                        <td key={MEDIA_THEMES[index] ?? index} className="heat-foot">
                          {total}
                        </td>
                      ))}
                      <td className="heat-foot heat-total">{outletGrandTotal}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ScaleLegend label="Cell shading: headlines" max={`0 → ${outletMax}`} />
            </>
          )}
        </Card>

        <Card
          title="Latest headlines"
          subtitle={
            latest.length > 0
              ? `${latest.length} of ${filteredHeadlines.length} in scope · newest first`
              : "Original articles"
          }
          className="media-latest"
        >
          {latestError ? (
            <p className="card-state" role="status">
              Data temporarily unavailable
            </p>
          ) : latest.length === 0 ? (
            <p className="inline-empty">No headlines in this period.</p>
          ) : (
            <>
              <ul className="headline-list">
                {latest.map((row, index) => {
                  const url = isSafeHttpUrl(row.url) ? row.url : "";
                  const date = normalizeDate(row.published_date);
                  const theme = String(row.theme ?? "").trim();
                  return (
                    <li key={`${String(row.url)}-${index}`} className="headline-item">
                      {url ? (
                        <a className="headline-title" href={url} target="_blank" rel="noopener noreferrer">
                          {String(row.title)}
                        </a>
                      ) : (
                        <span className="headline-title">{String(row.title)}</span>
                      )}
                      <p className="headline-meta">
                        {row.outlet ? `${String(row.outlet)} · ` : ""}
                        {date ? formatDayShort(date) : ""}
                        {theme ? ` · ${theme}` : ""}
                      </p>
                    </li>
                  );
                })}
              </ul>
              <p className="card-note">Links open the original article in a new tab.</p>
            </>
          )}
        </Card>
      </div>

      <p className="media-note">
        Media figures are computed from public headlines collected since {formatDay(CONFIG.sampleSince)}. The sheet’s
        aggregate tabs cover the last 28 days for terms and the last 90 days for outlet coverage; changing Period,
        Geography, Category or Status recomputes from headlines where applicable.
      </p>
    </>
  );
}
