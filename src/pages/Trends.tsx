import { CONFIG } from "../config";
import { tabRows } from "../data/source";
import { filterIncidents } from "../lib/filters";
import {
  biggestIncreases,
  cumulativeSeries,
  incidentsForScope,
  pollBuckets,
  weeklySeries,
  weeklyTrend,
} from "../lib/derive";
import { addDays, formatDay, formatDayShort } from "../lib/dates";
import { signed } from "../lib/format";
import { ScopeBar } from "../components/ui";
import {
  axisLabel,
  baseTextStyle,
  categoryAxis,
  DARK_GOLD,
  GRID_LINE,
  INK,
  NAVY,
  tooltipBase,
  valueAxis,
} from "../charts/echarts";
import { Card, ChartCard } from "../components/ChartCard";
import { firstTabError, sinceLabel } from "./shared";
import type { PageProps } from "./Overview";

function ts(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

function isoFromTs(value: number): string {
  return new Date(value).toISOString().slice(0, 10);
}

const POLL_DATE = CONFIG.pollingDates[0]?.date ?? "2027-01-16";
const LAST_POLL_DATE = CONFIG.pollingDates[CONFIG.pollingDates.length - 1]?.date ?? "2027-02-06";

function trendOption(points: ReturnType<typeof weeklySeries>, trend: ReturnType<typeof weeklyTrend>) {
  const first = points[0]?.week_start;
  const last = points[points.length - 1]?.week_start;
  if (!first || !last) return null;
  const firstTs = ts(first);
  const lastTs = ts(last);
  const endTs = Math.max(lastTs, ts(LAST_POLL_DATE));
  const xEnd = Math.max(0, Math.round((endTs - firstTs) / (7 * 86_400_000)));
  const barData = points.map((point) => [ts(point.week_start), point.incidents]);
  const series: any[] = [];

  if (trend) {
    const result = trend.result;
    const lower: [number, number][] = [];
    const diff: [number, number][] = [];
    points.forEach((point, index) => {
      const [lo, hi] = result.predictionInterval(index);
      const low = Math.max(0, lo);
      const high = Math.max(low, hi);
      lower.push([ts(point.week_start), Number(low.toFixed(2))]);
      diff.push([ts(point.week_start), Number((high - low).toFixed(2))]);
    });
    series.push(
      {
        type: "line",
        name: "Prediction band (lower)",
        stack: "band",
        data: lower,
        symbol: "none",
        silent: true,
        lineStyle: { opacity: 0 },
        areaStyle: { opacity: 0 },
        tooltip: { show: false },
        z: 1,
      },
      {
        type: "line",
        name: "Prediction band",
        stack: "band",
        data: diff,
        symbol: "none",
        silent: true,
        lineStyle: { opacity: 0 },
        areaStyle: { color: "rgba(233,196,106,0.28)" },
        tooltip: { show: false },
        z: 1,
      },
    );
  }

  series.push({
    type: "bar",
    name: "Verified incidents",
    data: barData,
    barMaxWidth: 11,
    itemStyle: {
      borderRadius: [5, 5, 0, 0],
      color: {
        type: "linear",
        x: 0,
        y: 0,
        x2: 0,
        y2: 1,
        colorStops: [
          { offset: 0, color: "#2C4B8C" },
          { offset: 1, color: "#1F3A76" },
        ],
      },
    },
    emphasis: { itemStyle: { color: "#182C5B" } },
    z: 3,
    markLine: {
      silent: true,
      symbol: "none",
      animation: false,
      lineStyle: { type: "dashed", color: "#7B8496", width: 1 },
      label: { show: false },
      data: CONFIG.pollingDates.map((poll) => ({
        xAxis: ts(poll.date),
        name: poll.label,
      })),
    },
  });

  if (trend) {
    const result = trend.result;
    series.push({
      type: "line",
      name: "Linear trend",
      data: [
        [firstTs, Number(Math.max(0, result.predict(0)).toFixed(2))],
        [endTs, Number(Math.max(0, result.predict(xEnd)).toFixed(2))],
      ],
      symbol: "none",
      silent: true,
      lineStyle: { type: "dashed", color: DARK_GOLD, width: 1.5 },
      tooltip: { show: false },
      z: 5,
    });
  }

  return {
    animation: true,
    grid: { left: 34, right: 18, top: 36, bottom: 26 },
    textStyle: baseTextStyle,
    tooltip: {
      ...tooltipBase,
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: "#9AA3B4", type: "dashed" } },
      formatter: (params: any[]) => {
        const bar = params.find((item) => item.seriesName === "Verified incidents");
        if (!bar?.value) return "";
        const [valueTs, count] = bar.value as [number, number];
        const day = isoFromTs(valueTs);
        const point = points.find((item) => item.week_start === day);
        return `<strong>Week of ${formatDay(day)}</strong><br/>Verified incidents: ${count}<br/>Confirmed deaths: ${point?.deaths ?? 0}`;
      },
    },
    xAxis: {
      type: "time",
      min: firstTs,
      max: endTs,
      axisLine: { lineStyle: { color: "#E4E7EE" } },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        ...axisLabel(),
        hideOverlap: true,
        formatter: (value: number) => formatDayShort(isoFromTs(value)),
      },
    },
    yAxis: valueAxis({ min: 0 }),
    series,
  };
}

function cumulativeOption(points: ReturnType<typeof cumulativeSeries>) {
  return {
    animation: true,
    grid: { left: 34, right: 86, top: 18, bottom: 26 },
    textStyle: baseTextStyle,
    tooltip: {
      ...tooltipBase,
      trigger: "axis",
      axisPointer: { type: "line", lineStyle: { color: "#9AA3B4", type: "dashed" } },
      formatter: (params: any[]) => {
        const index = Number(params?.[0]?.dataIndex ?? 0);
        const point = points[index];
        if (!point) return "";
        return `<strong>Week of ${formatDay(point.week_start)}</strong><br/>Incidents: ${point.incidents}<br/>Confirmed deaths: ${point.deaths}`;
      },
    },
    xAxis: categoryAxis({
      boundaryGap: false,
      data: points.map((point) => formatDayShort(point.week_start)),
      axisLabel: { ...axisLabel(), interval: 5, hideOverlap: true },
    }),
    yAxis: valueAxis({ min: 0 }),
    series: [
      {
        type: "line",
        name: "Incidents",
        data: points.map((point) => point.incidents),
        showSymbol: false,
        smooth: false,
        lineStyle: { color: NAVY, width: 2 },
        itemStyle: { color: NAVY },
        endLabel: {
          show: true,
          color: NAVY,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 10,
          fontWeight: 600,
          formatter: "Incidents {c}",
        },
      },
      {
        type: "line",
        name: "Confirmed deaths",
        data: points.map((point) => point.deaths),
        showSymbol: false,
        smooth: false,
        lineStyle: { color: "#B5422E", width: 1.8 },
        itemStyle: { color: "#B5422E" },
        endLabel: {
          show: true,
          color: "#B5422E",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 10,
          fontWeight: 600,
          formatter: "Deaths {c}",
        },
      },
    ],
  };
}

function pollOption(buckets: ReturnType<typeof pollBuckets>) {
  return {
    animation: true,
    grid: { left: 8, right: 8, top: 26, bottom: 24 },
    textStyle: baseTextStyle,
    tooltip: {
      ...tooltipBase,
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31,58,118,0.05)" } },
      formatter: (params: any[]) => {
        const point = params?.[0];
        const bucket = buckets[Number(point?.dataIndex ?? 0)];
        if (!bucket) return "";
        return `<strong>${bucket.label} days before poll</strong><br/>Verified incidents: ${bucket.count}`;
      },
    },
    xAxis: categoryAxis({
      data: buckets.map((bucket) => bucket.label),
      axisLabel: { ...axisLabel(), interval: 0, fontSize: 10 },
      axisLine: { lineStyle: { color: GRID_LINE } },
    }),
    yAxis: { type: "value", show: false, min: 0 },
    series: [
      {
        type: "bar",
        name: "Verified incidents",
        barMaxWidth: 36,
        itemStyle: {
          borderRadius: [5, 5, 0, 0],
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: "#2C4B8C" },
              { offset: 1, color: "#1F3A76" },
            ],
          },
        },
        label: {
          show: true,
          position: "top",
          color: INK,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 10.5,
          fontWeight: 700,
        },
        data: buckets.map((bucket) => bucket.count),
      },
    ],
  };
}

function maOption(points: ReturnType<typeof weeklySeries>) {
  return {
    animation: true,
    grid: { left: 34, right: 18, top: 14, bottom: 26 },
    textStyle: baseTextStyle,
    tooltip: {
      ...tooltipBase,
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31,58,118,0.05)" } },
      formatter: (params: any[]) => {
        const index = Number(params?.[0]?.dataIndex ?? 0);
        const point = points[index];
        if (!point) return "";
        return `<strong>Week of ${formatDay(point.week_start)}</strong><br/>Verified incidents: ${point.incidents}<br/>4-week average: ${point.ma4.toFixed(1)}`;
      },
    },
    xAxis: categoryAxis({
      data: points.map((point) => formatDayShort(point.week_start)),
      axisLabel: { ...axisLabel(), interval: 3, hideOverlap: true },
    }),
    yAxis: valueAxis({ min: 0 }),
    series: [
      {
        type: "bar",
        name: "Weekly incidents",
        data: points.map((point) => point.incidents),
        barMaxWidth: 12,
        itemStyle: { color: "#C9D3E8", borderRadius: [5, 5, 0, 0] },
        z: 1,
      },
      {
        type: "line",
        name: "4-week average",
        data: points.map((point) => Number(point.ma4.toFixed(2))),
        showSymbol: false,
        lineStyle: { color: NAVY, width: 2 },
        itemStyle: { color: NAVY },
        z: 3,
      },
    ],
  };
}

export function TrendsPage({ dataset, filters, asOf }: PageProps) {
  const incidents = tabRows(dataset, "incidents");
  const incidentsError = firstTabError(dataset, ["incidents"]);
  const since = "2026-07-01";
  const sinceRows = incidentsForScope(incidents, filters, true, since, asOf);

  const weeks = weeklySeries(sinceRows, since, asOf);
  const trend = weeklyTrend(weeks);
  const hasData = sinceRows.length > 0;
  const weeklyOpt = trendOption(weeks, trend);
  const weeklyTable = {
    columns: ["Week starting", "Verified incidents", "Confirmed deaths"],
    rows: weeks.map((week) => [formatDay(week.week_start), week.incidents, week.deaths]),
  };

  const cumulative = cumulativeSeries(sinceRows, since, asOf);
  const cumulativeOpt = cumulativeOption(cumulative);
  const cumulativeTable = {
    columns: ["Week starting", "Cumulative incidents", "Cumulative confirmed deaths"],
    rows: cumulative.map((point) => [formatDay(point.week_start), point.incidents, point.deaths]),
  };

  const buckets = pollBuckets(sinceRows, POLL_DATE);
  const totalBucketCount = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const pollOpt = pollOption(buckets);
  const pollTable = {
    columns: ["Days before presidential poll", "Verified incidents"],
    rows: buckets.map((bucket) => [bucket.label, bucket.count]),
  };

  const baseRows = filterIncidents(incidents, filters, asOf, { ignorePeriod: true });
  const increases = biggestIncreases(baseRows, asOf, 40)
    .filter((row) => row.change > 0)
    .slice(0, 6);
  const currentFrom = addDays(asOf, -29);
  const priorFrom = addDays(asOf, -59);
  const priorTo = addDays(asOf, -30);

  const maPoints = weeks;
  const maOpt = maOption(maPoints);
  const maTable = {
    columns: ["Week starting", "Verified incidents", "4-week average"],
    rows: maPoints.map((point) => [formatDay(point.week_start), point.incidents, point.ma4.toFixed(1)]),
  };
  const trendSlope = trend ? `${trend.result.slope >= 0 ? "+" : ""}${trend.result.slope.toFixed(2)}` : "";
  const cumulativeFinal = cumulative[cumulative.length - 1];
  const afterPollCount = buckets.find((bucket) => bucket.label === "After poll")?.count ?? 0;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Trends</h1>
          <p className="page-sub">
            Weekly, with polling dates · {sinceLabel(since)} to {formatDay(asOf)}
          </p>
        </div>
      </div>

      <ScopeBar
        filters={filters}
        asOf={asOf}
        count={sinceRows.length}
        unit="verified incidents since 1 Jul"
        periodNote="not applied on this page — full window since 1 Jul"
      />

      <ChartCard
        title="Incidents per week, with linear trend"
        subtitle={`${sinceLabel(since)} · Full window · Verified · OLS line · 95% prediction band`}
        error={incidentsError}
        option={hasData ? weeklyOpt : null}
        table={weeklyTable}
        height={270}
        ariaLabel="Weekly verified incidents with OLS linear trend, 95 percent prediction band and polling date markers"
        emptyText="No verified incidents in this period"
        className="trends-weekly"
        footer={
          <div className="trend-notes">
            <span className="trend-legend">
              <span className="trend-key">
                <span className="trend-swatch trend-swatch-bar" aria-hidden="true" />
                Weekly verified
              </span>
              <span className="trend-key">
                <span className="trend-swatch trend-swatch-line" aria-hidden="true" />
                OLS trend
              </span>
              <span className="trend-key">
                <span className="trend-swatch trend-swatch-band" aria-hidden="true" />
                95% prediction band
              </span>
              <span className="trend-poll-legend">
                {CONFIG.pollingDates.map((poll) => (
                  <span key={poll.label} className="trend-poll-key">
                    <span className="trend-poll-line" aria-hidden="true" />
                    {poll.label} · {formatDayShort(poll.date)}
                  </span>
                ))}
              </span>
            </span>
            <span className="trend-summary">
              {trend
                ? `Slope ${trendSlope} incidents/week · R² ${trend.result.r2.toFixed(2)} · n = ${trend.weeks} weeks`
                : hasData
                  ? "Trend hidden until 8 weeks with data"
                  : ""}
            </span>
          </div>
        }
      />

      <div className="trends-mid">
        <ChartCard
          title="Cumulative"
          subtitle={`${sinceLabel(since)} · Full window · Verified`}
          error={incidentsError}
          option={hasData ? cumulativeOpt : null}
          table={cumulativeTable}
          height={200}
          ariaLabel="Line chart of cumulative verified incidents and confirmed deaths since 1 July"
          emptyText="No verified incidents in this period"
          className="trends-cumulative"
          footer={
            cumulativeFinal ? (
              <p className="card-note">
                To {formatDay(cumulativeFinal.week_start)}: {cumulativeFinal.incidents} incidents ·{" "}
                {cumulativeFinal.deaths} confirmed deaths.
              </p>
            ) : null
          }
        />

        <ChartCard
          title="Days before presidential poll"
          subtitle={`${CONFIG.pollingDates[0]?.label ?? "Presidential"} poll · ${formatDay(POLL_DATE)} · Verified`}
          error={incidentsError}
          option={hasData && totalBucketCount > 0 ? pollOpt : null}
          table={pollTable}
          height={200}
          ariaLabel="Bar chart of verified incidents grouped by days before the presidential poll"
          emptyText="No verified incidents in this period"
          className="trends-poll"
          footer={
            totalBucketCount > 0 ? (
              <p className="card-note">
                {totalBucketCount} verified incidents in buckets · 150+ covers all earlier dates
                {afterPollCount > 0 ? ` · ${afterPollCount} after the poll` : ""}.
              </p>
            ) : null
          }
        />

        <Card
          title="Biggest increases"
          subtitle={`${formatDayShort(currentFrom)}–${formatDayShort(asOf)} vs ${formatDayShort(priorFrom)}–${formatDayShort(priorTo)}`}
          className="trends-increases"
          testId="biggest-increases"
        >
          {incidentsError ? (
            <p className="card-state" role="status">
              Data temporarily unavailable
            </p>
          ) : increases.length === 0 ? (
            <p className="inline-empty">No state recorded an increase over the prior 30 days.</p>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table compact-table increases-table">
                  <thead>
                    <tr>
                      <th scope="col">State</th>
                      <th scope="col" className="num">
                        30 days
                      </th>
                      <th scope="col" className="num">
                        Prior 30
                      </th>
                      <th scope="col" className="num">
                        Change
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {increases.map((row) => {
                      const tone = row.change > 0 ? "change-up" : row.change < 0 ? "change-down" : "change-flat";
                      return (
                        <tr key={row.state}>
                          <th scope="row">{row.state}</th>
                          <td className="num">{row.current}</td>
                          <td className="num">{row.prior}</td>
                          <td className={`num ${tone}`}>{signed(row.change)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="card-note">States with an increase only, ordered by absolute change.</p>
            </>
          )}
        </Card>
      </div>

      <ChartCard
        title="4-week moving average"
        subtitle={`Bars: weekly · line: 4-week average · ${sinceLabel(since)} · Full window`}
        error={incidentsError}
        option={hasData ? maOpt : null}
        table={maTable}
        height={200}
        ariaLabel="Weekly verified incident bars with a four-week moving average line since 1 July"
        emptyText="No verified incidents in this period"
        className="trends-ma"
        footer={
          hasData ? (
            <p className="card-note">The first 3 weeks average the weeks available so far; from week 4 onward the window is 4 weeks.</p>
          ) : null
        }
      />
    </>
  );
}
