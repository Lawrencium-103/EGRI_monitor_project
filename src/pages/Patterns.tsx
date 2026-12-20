import { CATEGORY_GROUPS } from "../config";
import { tabRows } from "../data/source";
import type { Row } from "../data/schema";
import { filterIncidents } from "../lib/filters";
import {
  categoryDetailCounts,
  categoryGroupCounts,
  categoryMixByMonth,
  concentration,
  deathsByCategoryGroup,
  incidentsForScope,
  zoneCategoryMatrix,
} from "../lib/derive";
import { COUNT_RAMP, oneDecimal, percent } from "../lib/format";
import { axisLabel, baseTextStyle, categoryAxis, tooltipBase, valueAxis } from "../charts/echarts";
import { ChartCard } from "../components/ChartCard";
import { PillBars, Ring, ScaleLegend, ScopeBar } from "../components/ui";
import { firstTabError, sinceLabel } from "./shared";
import type { PageProps } from "./Overview";

const GROUP_COLORS: Record<string, string> = {
  Violence: "#1F3A76",
  Intimidation: "#4D69A8",
  Misconduct: "#8EA3CF",
  Information: "#E9C46A",
  Other: "#B08A2E",
};

function sortedCategoryCounts(rows: Row[]): { label: string; value: number }[] {
  const counts = categoryGroupCounts(rows).map((row) => ({ label: row.category, value: row.count }));
  const other = counts.filter((row) => row.label.toLowerCase() === "other");
  const rest = counts.filter((row) => row.label.toLowerCase() !== "other");
  return [...rest, ...other];
}

function CategoryDonutChart({ items }: { items: { label: string; value: number }[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const size = 220;
  const center = size / 2;
  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const gap = items.length > 1 ? 3.5 : 0;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <div className="donut-graphic">
        <svg
          className="donut-svg"
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Donut chart of verified incidents by category group"
        >
          <circle cx={center} cy={center} r={radius} fill="none" stroke="#EDF0F5" stroke-width="26" />
          {items.map((item) => {
            const share = total > 0 ? Math.max(0, Math.min(1, item.value / total)) : 0;
            const length = share * circumference;
            const visible = Math.max(0, length - gap);
            const color = GROUP_COLORS[item.label] ?? "#1F3A76";
            const dashOffset = -offset;
            offset += length;
            if (visible <= 0) return null;
            return (
              <circle
                key={item.label}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={color}
                stroke-width="26"
                stroke-dasharray={`${visible} ${Math.max(0, circumference - visible)}`}
                stroke-dashoffset={dashOffset}
                transform={`rotate(-90 ${center} ${center})`}
              >
                <title>{`${item.label}: ${item.value} verified incident${item.value === 1 ? "" : "s"} (${(
                  share * 100
                ).toFixed(0)}%)`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="donut-center" aria-hidden="true">
          <span className="donut-total">{total}</span>
          <span className="donut-total-label">verified</span>
        </div>
      </div>
      <ul className="donut-legend" aria-label="Category groups, verified incidents and share">
        {items.map((item) => {
          const share = total > 0 ? (item.value / total) * 100 : 0;
          return (
            <li key={item.label}>
              <span
                className="legend-dot"
                style={{ backgroundColor: GROUP_COLORS[item.label] ?? "#1F3A76" }}
                aria-hidden="true"
              />
              <span className="donut-name">{item.label}</span>
              <span className="donut-count">{item.value}</span>
              <span className="donut-share">{share.toFixed(0)}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CategoryMix({ rows, asOf }: { rows: Row[]; asOf: string }) {
  const months = categoryMixByMonth(rows, "2026-07-01", asOf, asOf);
  const values = months.map((row) => row.values);
  const totals = months.map((row) => row.total);
  const option = {
    animation: true,
    grid: { left: 32, right: 10, top: 16, bottom: 28 },
    textStyle: baseTextStyle,
    tooltip: {
      ...tooltipBase,
      trigger: "axis",
      axisPointer: { type: "shadow", shadowStyle: { color: "rgba(31,58,118,0.05)" } },
      formatter: (params: any[]) => {
        const index = Number(params?.[0]?.dataIndex ?? 0);
        const month = months[index];
        if (!month) return "";
        const lines = CATEGORY_GROUPS.map((group) => {
          const color = GROUP_COLORS[group];
          return `<span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};margin-right:5px"></span>${group}: ${month.values[group]}`;
        });
        return `<strong>${month.label}${month.toDate ? " (to date)" : ""}</strong><br/>${lines.join("<br/>")}<br/><strong>Total: ${month.total}</strong>`;
      },
    },
    xAxis: categoryAxis({
      data: months.map((month) => `${month.label}${month.toDate ? "*" : ""}`),
      axisLabel: { ...axisLabel(), interval: 0 },
    }),
    yAxis: valueAxis({ min: 0 }),
    series: CATEGORY_GROUPS.map((group, groupIndex) => ({
      type: "bar",
      name: group,
      stack: "mix",
      barMaxWidth: 26,
      itemStyle: { color: GROUP_COLORS[group] },
      emphasis: { focus: "series" },
      data: months.map((_, monthIndex) => {
        const month = values[monthIndex];
        let topIndex = -1;
        for (let i = CATEGORY_GROUPS.length - 1; i >= 0; i -= 1) {
          const key = CATEGORY_GROUPS[i];
          if (key && (month?.[key] ?? 0) > 0) {
            topIndex = i;
            break;
          }
        }
        return {
          value: month?.[group] ?? 0,
          itemStyle: { borderRadius: groupIndex === topIndex ? [5, 5, 0, 0] : 0 },
        };
      }),
    })),
  };
  const table = {
    columns: ["Month", ...CATEGORY_GROUPS, "Total"],
    rows: months.map((month) => [
      `${month.label}${month.toDate ? " (to date)" : ""}`,
      ...CATEGORY_GROUPS.map((group) => month.values[group]),
      month.total,
    ]),
  };
  return {
    option: totals.some((total) => total > 0) ? option : null,
    table,
  };
}

function heatFill(value: number, max: number): { background: string; color: string } {
  if (!value) return { background: "#F5F7FA", color: "#5B6477" };
  const index = Math.min(COUNT_RAMP.length - 1, Math.floor((value / Math.max(1, max)) * COUNT_RAMP.length));
  return {
    background: COUNT_RAMP[index] as string,
    color: index >= 3 ? "#FFFFFF" : "#111A2E",
  };
}

export function PatternsPage({ dataset, filters, asOf }: PageProps) {
  const incidents = tabRows(dataset, "incidents");
  const incidentsError = firstTabError(dataset, ["incidents"]);
  const since = "2026-07-01";
  const sinceRows = incidentsForScope(incidents, filters, true, since, asOf);

  const cat = sortedCategoryCounts(sinceRows);
  const detailCounts = categoryDetailCounts(sinceRows);
  const radialTable = {
    columns: ["Category group", "Detailed category", "Verified incidents"],
    rows: detailCounts.map((row) => [row.group, row.category, row.count]),
  };

  const mix = CategoryMix({ rows: sinceRows, asOf });

  const zoneMatrix = zoneCategoryMatrix(sinceRows);
  const visibleZones =
    filters.geography.type === "nigeria" ? zoneMatrix : zoneMatrix.filter((row) => row.total > 0);
  const hasZoneData = visibleZones.some((row) => row.total > 0);
  const zoneRows = hasZoneData ? visibleZones : [];
  const zoneMax = Math.max(1, ...zoneRows.flatMap((row) => CATEGORY_GROUPS.map((group) => row.values[group])));
  const zoneColumnTotals = CATEGORY_GROUPS.map((group) =>
    zoneRows.reduce((sum, row) => sum + row.values[group], 0),
  );
  const zoneGrandTotal = zoneRows.reduce((sum, row) => sum + row.total, 0);

  const concentrationScope = filterIncidents(incidents, filters, asOf, {
    ignorePeriod: true,
    status: "all",
    since,
  });
  const conc = concentration(concentrationScope);
  const concTable = {
    columns: ["Measure", "Value", "Base"],
    rows: [
      ["Share in top 5 states", percent(conc.top5Share), `${conc.total} verified incidents`],
      ["Violent incidents share", percent(conc.violentShare), `${conc.total} verified incidents`],
      ["Confirmed deaths per incident", oneDecimal(conc.deathsPerIncident), `${conc.total} verified incidents`],
    ],
  };

  const deathCats = deathsByCategoryGroup(sinceRows);
  const deathTotal = deathCats.reduce((sum, row) => sum + row.deaths, 0);
  const deathItems = deathCats.map((row) => ({ label: row.category, value: row.deaths }));
  const deathTable = {
    columns: ["Category group", "Detailed category", "Confirmed deaths", "Share of deaths"],
    rows: detailCounts
      .filter((row) => row.deaths > 0)
      .sort((a, b) => b.deaths - a.deaths || a.group.localeCompare(b.group) || a.category.localeCompare(b.category))
      .map((row) => [
        row.group,
        row.category,
        row.deaths,
        deathTotal > 0 ? `${Math.round((row.deaths / deathTotal) * 100)}%` : "0%",
      ]),
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Patterns</h1>
          <p className="page-sub">What kinds of incidents, and where</p>
        </div>
      </div>

      <ScopeBar
        filters={filters}
        asOf={asOf}
        count={sinceRows.length}
        unit="verified incidents since 1 Jul"
        periodNote="not applied on this page — full window since 1 Jul"
      />

      <div className="patterns-top">
        <ChartCard
          title="Category composition"
          subtitle={`${sinceLabel(since)} · Full window · Verified · share of incidents`}
          error={incidentsError}
          table={radialTable}
          emptyText="No verified incidents in this period"
          isEmpty={cat.length === 0}
          className="patterns-radial"
          footer={
            sinceRows.length > 0 ? (
              <p className="card-note">
                {sinceRows.length} verified incidents · shares rounded to the nearest whole percent.
              </p>
            ) : null
          }
        >
          {cat.length > 0 ? <CategoryDonutChart items={cat} /> : null}
        </ChartCard>

        <ChartCard
          title="Category mix by month"
          subtitle={`${sinceLabel(since)} · Full window · Verified`}
          error={incidentsError}
          option={mix.option}
          table={mix.table}
          height={300}
          ariaLabel="Stacked columns showing verified incidents by category group and month"
          emptyText="No verified incidents in this period"
          className="patterns-mix"
          footer={
            <ul className="inline-legend" aria-label="Category groups">
              {CATEGORY_GROUPS.map((group) => (
                <li key={group}>
                  <span className="legend-dot" style={{ backgroundColor: GROUP_COLORS[group] }} aria-hidden="true" />
                  {group}
                </li>
              ))}
              <li className="legend-note">* month to date</li>
            </ul>
          }
        />
      </div>

      <div className="patterns-mid">
        <ChartCard
          title="Zone × category"
          subtitle={`${sinceLabel(since)} · Full window · Verified incidents`}
          error={incidentsError}
          table={
            zoneRows.length > 0
              ? {
                  columns: ["Zone", ...CATEGORY_GROUPS, "Total"],
                  rows: [
                    ...zoneRows.map((row) => [
                      row.zone,
                      ...CATEGORY_GROUPS.map((group) => row.values[group]),
                      row.total,
                    ]),
                    ["All zones", ...zoneColumnTotals, zoneGrandTotal],
                  ],
                }
              : null
          }
          className="patterns-heat"
          emptyText="No verified incidents in this period"
          footer={
            zoneRows.length > 0 ? (
              <>
                <ScaleLegend label="Cell shading: verified incidents" max={`0 → ${zoneMax}`} />
                <p className="card-note">Counts, not rates. Row totals and the all-zones row are shown.</p>
              </>
            ) : null
          }
        >
          {zoneRows.length > 0 ? (
            <div className="table-scroll heat-wrap">
              <table className="heat-table">
                <thead>
                  <tr>
                    <th scope="col">Zone</th>
                    {CATEGORY_GROUPS.map((group) => (
                      <th key={group} scope="col">
                        {group}
                      </th>
                    ))}
                    <th scope="col" className="heat-total">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {zoneRows.map((row) => (
                    <tr key={row.zone}>
                      <th scope="row">{row.zone}</th>
                      {CATEGORY_GROUPS.map((group) => {
                        const value = row.values[group];
                        const style = heatFill(value, zoneMax);
                        return (
                          <td key={group} style={{ backgroundColor: style.background, color: style.color }}>
                            {value}
                          </td>
                        );
                      })}
                      <td className="heat-total">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">All zones</th>
                    {zoneColumnTotals.map((total, index) => (
                      <td key={CATEGORY_GROUPS[index] ?? index} className="heat-foot">
                        {total}
                      </td>
                    ))}
                    <td className="heat-foot heat-total">{zoneGrandTotal}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Concentration"
          subtitle={`All verified · since 1 Jul · n = ${conc.total}`}
          error={incidentsError}
          table={concTable}
          emptyText="No verified incidents in this period"
          isEmpty={conc.total === 0}
          className="patterns-conc"
          footer={
            conc.total > 0 ? (
              <p className="card-note">Top 5 states share and violent share use all {conc.total} verified incidents; deaths per incident uses confirmed deaths only.</p>
            ) : null
          }
        >
          {conc.total > 0 ? (
            <ul className="conc-list">
              <li className="conc-item">
                <Ring
                  fraction={conc.top5Share}
                  size={64}
                  stroke={6}
                  color="#1F3A76"
                  label={`${percent(conc.top5Share)} of verified incidents in the top 5 states`}
                >
                  <span className="conc-value">{percent(conc.top5Share)}</span>
                </Ring>
                <span className="conc-label">of incidents in the top 5 states</span>
              </li>
              <li className="conc-item">
                <Ring
                  fraction={conc.violentShare}
                  size={64}
                  stroke={6}
                  color="#B5422E"
                  label={`${percent(conc.violentShare)} of verified incidents are violent`}
                >
                  <span className="conc-value">{percent(conc.violentShare)}</span>
                </Ring>
                <span className="conc-label">violent incidents</span>
              </li>
              <li className="conc-item">
                <div className="conc-stat" aria-label={`${oneDecimal(conc.deathsPerIncident)} confirmed deaths per verified incident`}>
                  {oneDecimal(conc.deathsPerIncident)}
                </div>
                <span className="conc-label">confirmed deaths per incident (count, not a share)</span>
              </li>
            </ul>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Deaths by category group"
          subtitle={`${sinceLabel(since)} · Full window · Confirmed`}
          error={incidentsError}
          table={deathTable}
          emptyText="No confirmed deaths recorded in this period"
          isEmpty={deathItems.length === 0}
          className="patterns-deaths"
          footer={
            deathItems.length > 0 ? (
              <p className="card-note">
                {deathTotal} confirmed deaths across {deathCats.length} categor{deathCats.length === 1 ? "y" : "ies"} ·
                confirmed figures only.
              </p>
            ) : null
          }
        >
          {deathItems.length > 0 ? <PillBars items={deathItems} unit="deaths" total={deathTotal} /> : null}
        </ChartCard>
      </div>
    </>
  );
}
