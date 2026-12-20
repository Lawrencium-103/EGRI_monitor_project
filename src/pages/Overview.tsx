import { useEffect, useState } from "preact/hooks";
import { CONFIG } from "../config";
import type { Dataset } from "../data/source";
import { tabRows } from "../data/source";
import type { Row } from "../data/schema";
import type { Filters } from "../lib/filters";
import { filterIncidents, resolvePeriod } from "../lib/filters";
import { formatDay, formatDayShort } from "../lib/dates";
import {
  categoryDetailCounts,
  categoryGroupCounts,
  computeKpis,
  incidentsForScope,
  topStates,
  weeklySeries,
} from "../lib/derive";
import { STATE_NAMES } from "../lib/geo";
import { ensureStatesMap, STATES_MAP_NAME } from "../lib/geoAssets";
import { overviewRiskMapData, riskLegend, stateAggInfo, stateMapOption } from "../charts/maps";
import { baseTextStyle, categoryAxis, axisLabel, NAVY, tooltipBase, valueAxis } from "../charts/echarts";
import { Card, ChartCard } from "../components/ChartCard";
import { KpiCard } from "../components/KpiCard";
import { MapLegend, PillBars, ScopeBar, StateJumpSelect } from "../components/ui";
import { firstTabError, rangeSubtitle, sinceLabel } from "./shared";

export interface PageProps {
  dataset: Dataset;
  filters: Filters;
  asOf: string;
  onSelectState: (state: string) => void;
  onNavigate?: (path: string) => void;
}

function categoryRows(rows: Row[]): { label: string; value: number }[] {
  const counts = categoryGroupCounts(rows).map((row) => ({ label: row.category, value: row.count }));
  const other = counts.filter((row) => row.label.toLowerCase() === "other");
  const rest = counts.filter((row) => row.label.toLowerCase() !== "other");
  return [...rest, ...other];
}

export function OverviewPage({ dataset, filters, asOf, onSelectState, onNavigate }: PageProps) {
  const range = resolvePeriod(filters, asOf);
  const incidents = tabRows(dataset, "incidents");
  const stateAgg = tabRows(dataset, "stateAgg");
  const riskHistory = tabRows(dataset, "riskHistory");
  const histKpis = tabRows(dataset, "histKpis");
  const aggKpis = tabRows(dataset, "kpis");
  const bulletins = tabRows(dataset, "bulletins");

  const incidentsError = firstTabError(dataset, ["incidents"]);
  const kpiError = firstTabError(dataset, ["incidents", "stateAgg", "riskHistory", "histKpis"]);
  const mapError = firstTabError(dataset, ["stateAgg"]);
  const bulletinsError = firstTabError(dataset, ["bulletins"]);

  const kpis = computeKpis({ incidents, stateAgg, riskHistory, histKpis, aggKpis, filters, asOf });

  const [statesReady, setStatesReady] = useState(false);
  const [statesError, setStatesError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    ensureStatesMap()
      .then(() => {
        if (alive) setStatesReady(true);
      })
      .catch((error) => {
        console.error("[EGRI] State boundaries could not be loaded", error);
        if (alive) setStatesError("State boundaries could not be loaded");
      });
    return () => {
      alive = false;
    };
  }, []);

  const infos = stateAggInfo(stateAgg);
  const selected = filters.geography.type === "state" ? filters.geography.value : "";
  const riskData = overviewRiskMapData(infos, STATE_NAMES, selected);
  const riskOption = statesReady
    ? stateMapOption(STATES_MAP_NAME, riskData)
    : null;
  const riskTable = {
    columns: ["State", "Zone", "Risk level", "Verified (all time)", "Confirmed deaths"],
    rows: STATE_NAMES.map((state) => {
      const info = infos.get(state);
      return [
        state,
        info?.zone ?? "",
        info?.risk ?? "Not assessed",
        info?.verifiedTotal ?? 0,
        info?.deaths ?? 0,
      ];
    }),
  };

  const periodRows = filterIncidents(incidents, filters, asOf);
  const since = CONFIG.sampleSince;
  const sinceRows = incidentsForScope(incidents, filters, true, since, asOf);
  const weeks = weeklySeries(sinceRows, since, asOf);

  const weeklyOption =
    sinceRows.length > 0
      ? {
          animation: true,
          grid: { left: 30, right: 8, top: 10, bottom: 24 },
          textStyle: baseTextStyle,
          tooltip: {
            ...tooltipBase,
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31,58,118,0.05)" } },
            formatter: (params: any[]) => {
              const point = params?.[0];
              const index = Number(point?.dataIndex ?? 0);
              const week = weeks[index];
              if (!week) return "";
              return `<strong>Week of ${formatDay(week.week_start)}</strong><br/>Verified incidents: ${week.incidents}<br/>Confirmed deaths: ${week.deaths}`;
            },
          },
          xAxis: categoryAxis({
            data: weeks.map((week) => formatDayShort(week.week_start)),
            axisLabel: { ...axisLabel(), interval: 3, hideOverlap: true },
          }),
          yAxis: valueAxis({ min: 0 }),
          series: [
            {
              type: "bar",
              name: "Verified incidents",
              barMaxWidth: 12,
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
              data: weeks.map((week) => week.incidents),
            },
          ],
        }
      : null;

  const weeklyTable = {
    columns: ["Week starting", "Verified incidents", "Confirmed deaths"],
    rows: weeks.map((week) => [formatDay(week.week_start), week.incidents, week.deaths]),
  };

  const top = topStates(periodRows, 6);
  const topItems = top.map((row) => ({ label: row.state, value: row.count }));
  const topSum = top.reduce((sum, row) => sum + row.count, 0);
  const topShare = periodRows.length > 0 ? Math.round((topSum / periodRows.length) * 100) : 0;
  const topTable = {
    columns: ["State", "Verified incidents", "Share of period"],
    rows: top.map((row) => [
      row.state,
      row.count,
      periodRows.length > 0 ? `${Math.round((row.count / periodRows.length) * 100)}%` : "0%",
    ]),
  };

  const cat = categoryRows(sinceRows);
  const catItems = cat.map((row) => ({ label: row.label, value: row.value }));
  const catTable = {
    columns: ["Category group", "Detailed category", "Verified incidents", "Share"],
    rows: categoryDetailCounts(sinceRows).map((row) => [
      row.group,
      row.category,
      row.count,
      sinceRows.length > 0 ? `${Math.round((row.count / sinceRows.length) * 100)}%` : "0%",
    ]),
  };

  const peakWeek = weeks.reduce<{ week_start: string; incidents: number } | null>(
    (best, week) => (!best || week.incidents > best.incidents ? week : best),
    null,
  );

  const publishedBulletins = bulletins
    .filter((row) => String(row.status).toLowerCase() === "published")
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 3);

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">National overview</h1>
          <p className="page-sub">
            Verified incidents · {range.label} · {rangeSubtitle(range)}
          </p>
        </div>
      </div>

      <ScopeBar
        filters={filters}
        asOf={asOf}
        count={periodRows.length}
        unit="verified incidents dated in this period"
      />

      <div className="kpi-grid">
        <KpiCard
          title="Verified incidents"
          value={kpis.incidents.value}
          change={kpis.incidents.change}
          changeLabel="vs prior 7 days"
          series={kpis.sparklines.incidents}
          accent="#1F3A76"
          note="Verified incidents in the selected period. Change compares the last 7 days with the prior 7 days."
          error={kpiError}
          testId="kpi-verified-incidents"
        />
        <KpiCard
          title="Confirmed deaths"
          value={kpis.deaths.value}
          change={kpis.deaths.change}
          changeLabel="vs prior 7 days"
          series={kpis.sparklines.deaths}
          accent="#B5422E"
          note="Confirmed deaths only. Change compares the last 7 days with the prior 7 days."
          error={kpiError}
          testId="kpi-confirmed-deaths"
        />
        <KpiCard
          title="Confirmed injuries"
          value={kpis.injuries.value}
          change={kpis.injuries.change}
          changeLabel="vs prior 7 days"
          series={kpis.sparklines.injuries}
          accent="#4D69A8"
          note="Confirmed injuries only. Change compares the last 7 days with the prior 7 days."
          error={kpiError}
          testId="kpi-confirmed-injuries"
        />
        <KpiCard
          title="States affected"
          value={kpis.states.value}
          denominator={37}
          change={kpis.states.change}
          changeLabel="vs prior 7 days"
          series={kpis.sparklines.states}
          accent="#1F3A76"
          note="Distinct states with at least one verified incident in the period. Change compares distinct states in the last 7 days with the prior 7 days."
          ring={{
            fraction: kpis.states.value / 37,
            color: NAVY,
            label: `${kpis.states.value} of 37 states affected`,
          }}
          error={kpiError}
          testId="kpi-states-affected"
        />
        <KpiCard
          title="High or Critical states"
          value={kpis.highCritical.value}
          denominator={37}
          change={kpis.highCritical.change}
          changeLabel="new in last 7 days"
          series={kpis.sparklines.highCritical}
          accent="#B08A2E"
          note="States currently rated High or Critical in the approved agg_state tab. Change counts risk upgrades to High or Critical in the last 7 days."
          ring={{
            fraction: kpis.highCritical.value / 37,
            color: "#E9C46A",
            label: `${kpis.highCritical.value} of 37 states rated High or Critical`,
          }}
          error={kpiError}
          testId="kpi-high-critical-states"
        />
      </div>

      <div className="overview-main">
        <ChartCard
          title="Risk by state"
          subtitle="Colour: risk level · number: all verified"
          error={mapError ?? statesError}
          isLoading={!statesReady && !mapError && !statesError}
          option={riskOption}
          ariaLabel="Choropleth map of Nigeria showing each state's risk level colour and verified incident count"
          table={riskTable}
          className="map-card overview-map-card"
          chartClassName="map-chart map-chart-states"
          onSelect={onSelectState}
          testId="overview-risk-map"
          footer={
            <>
              <div className="map-foot">
                <MapLegend items={riskLegend()} />
                <div className="map-foot-links">
                  <StateJumpSelect
                    value={selected}
                    onChange={onSelectState}
                    label="Open a state"
                    placeholder="Select a state…"
                  />
                  {onNavigate ? (
                    <button type="button" className="text-link" onClick={() => onNavigate("/states")}>
                      Open states and LGAs
                    </button>
                  ) : null}
                </div>
              </div>
              {riskHistory.length === 0 && !firstTabError(dataset, ["riskHistory"]) ? (
                <p className="card-note card-empty-note">No approved risk levels yet.</p>
              ) : null}
              <p className="card-note">
                Risk levels are analyst-approved in <code>agg_state</code> and do not change with filters. The number on
                each state is all-time verified incidents.
              </p>
            </>
          }
        />

        <div className="overview-side">
          <ChartCard
            title="Incidents per week"
            subtitle={`${sinceLabel(since)} · Full window · Verified`}
            error={incidentsError}
            option={weeklyOption}
            height={170}
            ariaLabel="Bar chart of verified incidents per week since 1 July"
            table={weeklyTable}
            className="overview-weekly"
            emptyText="No verified incidents in this period"
            footer={
              peakWeek && sinceRows.length > 0 ? (
                <p className="card-note">
                  {weeks.length} weeks · {sinceRows.length} verified · peak {peakWeek.incidents} (week of{" "}
                  {formatDayShort(peakWeek.week_start)})
                </p>
              ) : null
            }
          />
          <ChartCard
            title={`Most incidents, ${range.label.toLowerCase()}`}
            subtitle="By state · Verified · share of period"
            error={incidentsError}
            table={topTable}
            className="overview-top"
            emptyText="No verified incidents in this period"
            footer={
              top.length > 0 ? (
                <p className="card-note">
                  Top {top.length} of 37 states · {topShare}% of {periodRows.length} verified incidents in this period.
                </p>
              ) : null
            }
          >
            {topItems.length > 0 ? <PillBars items={topItems} total={periodRows.length} /> : null}
          </ChartCard>
        </div>
      </div>

      <div className="overview-bottom">
        <ChartCard
          title="By category group"
          subtitle={`${sinceLabel(since)} · Full window · Verified · share of total`}
          error={incidentsError}
          table={catTable}
          className="overview-category"
          emptyText="No verified incidents in this period"
          footer={
            sinceRows.length > 0 ? (
              <p className="card-note">
                {sinceRows.length} verified incidents since 1 Jul 2026 · detailed categories in the table view.
              </p>
            ) : null
          }
        >
          {catItems.length > 0 ? <PillBars items={catItems} total={sinceRows.length} /> : null}
        </ChartCard>

        <Card
          title="Latest bulletins"
          subtitle="All approved"
          className="overview-bulletins"
          testId="latest-bulletins"
        >
          {bulletinsError ? (
            <p className="card-state">Data temporarily unavailable</p>
          ) : publishedBulletins.length === 0 ? (
            <p className="inline-empty">No bulletins yet.</p>
          ) : (
            <ul className="bulletin-list">
              {publishedBulletins.map((row) => (
                <li key={String(row.bulletin_id)} className="bulletin-item">
                  <time className="bulletin-date" dateTime={String(row.date)}>
                    {formatDayShort(String(row.date))}
                  </time>
                  <span className="bulletin-title">{String(row.title)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
