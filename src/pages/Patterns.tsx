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
import { EChart } from "../components/EChart";
import { PillBars, Ring } from "../components/ui";
import { firstTabError, sinceLabel } from "./shared";
import type { PageProps } from "./Overview";

const GROUP_COLORS: Record<string, string> = {
  Violence: "#1F3A76",
  Intimidation: "#4D69A8",
  Misconduct: "#8EA3CF",
  Information: "#E9C46A",
  Other: "#B08A2E",
};

const RADIAL_COLORS = ["#1F3A76", "#2C4B8C", "#3E5B9C", "#4D69A8", "#8EA3CF", "#B08A2E", "#5B6477"];

function sortedCategoryCounts(rows: Row[]): { label: string; value: number }[] {
  const counts = categoryGroupCounts(rows).map((row) => ({ label: row.category, value: row.count }));
  const other = counts.filter((row) => row.label.toLowerCase() === "other");
  const rest = counts.filter((row) => row.label.toLowerCase() !== "other");
  return [...rest, ...other];
}

function radialOption(items: { label: string; value: number }[]): any | null {
  if (items.length === 0) return null;
  const max = Math.max(1, ...items.map((item) => item.value));
  const fractions = items.map((item) => item.value / max);
  const colors = items.map((_, index) => RADIAL_COLORS[index % RADIAL_COLORS.length] as string);
  return {
    animation: false,
    series: [
      {
        type: "custom",
        coordinateSystem: "none",
        silent: true,
        data: items.map((item) => item.value),
        renderItem: (_params: any, api: any) => {
          const width = api.getWidth();
          const height = api.getHeight();
          const cx = width / 2;
          const cy = height / 2;
          const outer = Math.min(width, height) * 0.43;
          const inner = outer * 0.34;
          const count = items.length;
          const gap = count > 1 ? (outer - inner) / count : outer - inner;
          const thickness = Math.max(4, gap * 0.62);
          const start = Math.PI * 0.75;
          const totalAngle = Math.PI * 2 * 0.82;
          const children: any[] = [];
          items.forEach((_, index) => {
            const r = outer - index * gap;
            const r0 = Math.max(inner * 0.35, r - thickness);
            const frac = fractions[index] ?? 0;
            const color = colors[index] ?? "#1F3A76";
            children.push({
              type: "arc",
              shape: { cx, cy, r, r0, startAngle: start, endAngle: start + totalAngle, clockwise: true },
              style: { fill: "#EEF1F6" },
            });
            if (frac > 0) {
              children.push({
                type: "arc",
                shape: {
                  cx,
                  cy,
                  r,
                  r0,
                  startAngle: start,
                  endAngle: start + totalAngle * Math.max(0.018, frac),
                  clockwise: true,
                },
                style: { fill: color },
              });
            }
          });
          return { type: "group", children };
        },
      },
    ],
  };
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
  const radial = radialOption(cat);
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

  const concentrationScope = filterIncidents(incidents, filters, asOf, {
    ignorePeriod: true,
    status: "all",
    since,
  });
  const conc = concentration(concentrationScope);
  const concItems = [
    {
      fraction: conc.top5Share,
      color: "#1F3A76",
      value: percent(conc.top5Share),
      label: "of incidents in the top 5 states",
    },
    {
      fraction: conc.violentShare,
      color: "#B5422E",
      value: percent(conc.violentShare),
      label: "violent incidents",
    },
    {
      fraction: Math.min(1, conc.deathsPerIncident),
      color: "#E9C46A",
      value: oneDecimal(conc.deathsPerIncident),
      label: "confirmed deaths per incident",
    },
  ];
  const concTable = {
    columns: ["Measure", "Value"],
    rows: [
      ["Share in top 5 states", percent(conc.top5Share)],
      ["Violent incidents share", percent(conc.violentShare)],
      ["Confirmed deaths per incident", oneDecimal(conc.deathsPerIncident)],
    ],
  };

  const deathCats = deathsByCategoryGroup(sinceRows);
  const deathItems = deathCats.map((row) => ({ label: row.category, value: row.deaths }));
  const deathTable = {
    columns: ["Category group", "Detailed category", "Confirmed deaths"],
    rows: detailCounts
      .filter((row) => row.deaths > 0)
      .sort((a, b) => b.deaths - a.deaths || a.group.localeCompare(b.group) || a.category.localeCompare(b.category))
      .map((row) => [row.group, row.category, row.deaths]),
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Patterns</h1>
          <p className="page-sub">What kinds of incidents, and where</p>
        </div>
      </div>

      <div className="patterns-top">
        <ChartCard
          title="By category"
          subtitle={`${sinceLabel(since)} · Verified · arc length = incidents`}
          error={incidentsError}
          table={radialTable}
          emptyText="No verified incidents in this period"
          isEmpty={cat.length === 0}
          className="patterns-radial"
        >
          {radial ? (
            <div className="radial-wrap">
              <EChart
                option={radial}
                ariaLabel="Radial bar chart of verified incidents by category since 1 July"
                className="radial-chart"
                style={{ height: "300px" }}
              />
              <ul className="radial-legend" aria-label="Categories and verified incidents">
                {cat.map((row, index) => (
                  <li key={row.label}>
                    <span
                      className="legend-dot"
                      style={{ backgroundColor: RADIAL_COLORS[index % RADIAL_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="radial-label">{row.label}</span>
                    <span className="radial-value">{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Category mix by month"
          subtitle={`${sinceLabel(since)} · Verified`}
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
              <li className="legend-note">* to date</li>
            </ul>
          }
        />
      </div>

      <div className="patterns-mid">
        <ChartCard
          title="Zone × category"
          subtitle={`${sinceLabel(since)} · Verified incidents`}
          error={incidentsError}
          table={
            zoneRows.length > 0
              ? {
                  columns: ["Zone", ...CATEGORY_GROUPS, "Total"],
                  rows: zoneRows.map((row) => [
                    row.zone,
                    ...CATEGORY_GROUPS.map((group) => row.values[group]),
                    row.total,
                  ]),
                }
              : null
          }
          className="patterns-heat"
          emptyText="No verified incidents in this period"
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Concentration"
          subtitle="All verified · since 1 Jul"
          error={incidentsError}
          table={concTable}
          emptyText="No verified incidents in this period"
          isEmpty={conc.total === 0}
          className="patterns-conc"
        >
          {conc.total > 0 ? (
            <ul className="conc-list">
              {concItems.map((item) => (
                <li key={item.label} className="conc-item">
                  <Ring
                    fraction={item.fraction}
                    size={64}
                    stroke={6}
                    color={item.color}
                    label={`${item.value} ${item.label}`}
                  >
                    <span className="conc-value">{item.value}</span>
                  </Ring>
                  <span className="conc-label">{item.label}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </ChartCard>

        <ChartCard
          title="Deaths by category"
          subtitle={`${sinceLabel(since)} · Confirmed`}
          error={incidentsError}
          table={deathTable}
          emptyText="No confirmed deaths recorded in this period"
          isEmpty={deathItems.length === 0}
          className="patterns-deaths"
        >
          {deathItems.length > 0 ? <PillBars items={deathItems} unit="deaths" /> : null}
        </ChartCard>
      </div>
    </>
  );
}
