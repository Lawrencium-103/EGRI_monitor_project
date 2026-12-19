import { RISK_LEVELS } from "../config";
import { formatDay } from "../lib/dates";
import { COUNT_RAMP, number, RISK_COLORS, riskLevel, shortStateName } from "../lib/format";
import { canonicalStateName } from "../lib/geo";
import type { GeoFeature } from "../lib/polylabel";
import { DEEP_NAVY, FONT, GOLD, INK, LINE, MUTED, NAVY, tooltipBase } from "./echarts";

export interface StateAggInfo {
  state: string;
  zone: string;
  risk: ReturnType<typeof riskLevel>;
  riskApproved: string;
  verifiedTotal: number;
  verified30d: number;
  prior30d: number;
  deaths: number;
  injuries: number;
  lastIncident: string;
}

export function stateAggInfo(rows: Record<string, string | number>[]): Map<string, StateAggInfo> {
  const map = new Map<string, StateAggInfo>();
  for (const row of rows) {
    const state = canonicalStateName(row.state);
    if (!state) continue;
    const n = (key: string) => Number(row[key]) || 0;
    map.set(state, {
      state,
      zone: String(row.zone ?? ""),
      risk: riskLevel(row.risk_level),
      riskApproved: String(row.risk_approved_date ?? ""),
      verifiedTotal: n("verified_total"),
      verified30d: n("verified_30d"),
      prior30d: n("verified_prior_30d"),
      deaths: n("confirmed_deaths"),
      injuries: n("confirmed_injuries"),
      lastIncident: String(row.last_incident_date ?? ""),
    });
  }
  return map;
}

export function countFillIndex(value: number, max: number): number {
  if (!value || value <= 0) return 0;
  if (max <= 1) return COUNT_RAMP.length - 1;
  return Math.min(COUNT_RAMP.length - 1, 1 + Math.floor((value / max) * (COUNT_RAMP.length - 1) - 0.0001));
}

export function countFill(value: number, max: number): string {
  return COUNT_RAMP[countFillIndex(value, max)] as string;
}

export function countLabelColor(value: number, max: number): string {
  return countFillIndex(value, max) >= 3 ? "#FFFFFF" : INK;
}

function labelStyle(color: string) {
  const dark = color === "#FFFFFF";
  return {
    color,
    fontFamily: FONT,
    fontSize: 10,
    fontWeight: 600,
    lineHeight: 12,
    textBorderColor: dark ? "rgba(17,26,46,0.35)" : "rgba(255,255,255,0.92)",
    textBorderWidth: dark ? 2 : 2.5,
  };
}

function mapBase(mapName: string) {
  return {
    animation: true,
    animationDuration: 350,
    tooltip: {
      ...tooltipBase,
      trigger: "item",
      confine: true,
      formatter: (params: any) => {
        const data = params?.data ?? {};
        return data.tooltip ?? `<strong>${params?.name ?? ""}</strong>`;
      },
    },
    series: [
      {
        type: "map",
        map: mapName,
        roam: false,
        selectedMode: false,
        nameProperty: "name",
        itemStyle: { borderColor: "#FFFFFF", borderWidth: 0.7, areaColor: "#E9ECF2" },
        emphasis: {
          itemStyle: { areaColor: "rgba(233,196,106,0.55)", borderColor: DEEP_NAVY, borderWidth: 1.3 },
          label: { show: true },
        },
        select: { disabled: true },
        label: { show: true, ...labelStyle(INK) },
        labelLayout: { hideOverlap: true },
      },
    ],
  };
}

function labelColorForFill(hex: string): string {
  if (hex === RISK_COLORS.High || hex === RISK_COLORS.Critical) return "#FFFFFF";
  return INK;
}

export interface StateMapDatum {
  name: string;
  value: number;
  fill: string;
  label: string;
  labelColor: string;
  tooltip: string;
  emphasizedBorder?: string;
}

export function stateMapOption(mapName: string, data: StateMapDatum[]): any {
  const base = mapBase(mapName);
  return {
    ...base,
    series: [
      {
        ...base.series[0],
        label: {
          show: true,
          ...labelStyle(INK),
          formatter: (params: any) => params?.data?.label ?? params?.name ?? "",
        },
        data: data.map((item) => ({
          name: item.name,
          value: item.value,
          tooltip: item.tooltip,
          label: { ...labelStyle(item.labelColor), formatter: item.label },
          itemStyle: {
            areaColor: item.fill,
            borderColor: item.emphasizedBorder ?? "#FFFFFF",
            borderWidth: item.emphasizedBorder ? 1.8 : 0.7,
          },
        })),
      },
    ],
  };
}

const SHORT_RISK: Record<string, string> = {
  "Not assessed": "Not assessed",
  Low: "Low",
  Medium: "Medium",
  "Medium-High": "Med-High",
  High: "High",
  Critical: "Critical",
};

export function stateDetailTooltip(info: StateAggInfo, periodCount: number, periodDeaths: number, periodLabel: string): string {
  return [
    `<strong>${info.state}</strong>`,
    `Zone: ${info.zone || "—"}`,
    `Risk: ${info.risk}${info.riskApproved ? ` <span style="color:#5B6477">(${formatDay(info.riskApproved)})</span>` : ""}`,
    `${periodLabel}: ${number(periodCount)} incident${periodCount === 1 ? "" : "s"}, ${number(periodDeaths)} death${periodDeaths === 1 ? "" : "s"}`,
    `All verified: ${number(info.verifiedTotal)} · last 30 days: ${number(info.verified30d)}`,
    `Confirmed deaths (all verified): ${number(info.deaths)}`,
    `Last incident: ${info.lastIncident ? formatDay(info.lastIncident) : "—"}`,
  ].join("<br/>");
}

export function overviewRiskMapData(
  infos: Map<string, StateAggInfo>,
  stateNames: string[],
  selected: string,
): StateMapDatum[] {
  return stateNames
    .map((name) => {
      const info: StateAggInfo =
        infos.get(name) ??
        {
          state: name,
          zone: "",
          risk: "Not assessed",
          riskApproved: "",
          verifiedTotal: 0,
          verified30d: 0,
          prior30d: 0,
          deaths: 0,
          injuries: 0,
          lastIncident: "",
        };
      const fill = RISK_COLORS[info.risk];
      return {
        name,
        value: RISK_LEVELS.indexOf(info.risk),
        fill,
        label: `${shortStateName(name)}\n${info.verifiedTotal}`,
        labelColor: labelColorForFill(fill),
        tooltip: stateDetailTooltip(info, info.verified30d, info.deaths, "Last 30 days"),
        emphasizedBorder: name === selected ? GOLD : undefined,
        verifiedTotal: info.verifiedTotal,
      };
    })
    .sort((a, b) => b.verifiedTotal - a.verifiedTotal)
    .map(({ verifiedTotal: _verifiedTotal, ...datum }) => datum);
}

export function nationalMapData(opts: {
  measure: "risk" | "incidents" | "deaths";
  stateNames: string[];
  infos: Map<string, StateAggInfo>;
  counts: Map<string, number>;
  deaths: Map<string, number>;
  max: number;
  periodLabel: string;
  selected: string;
}): StateMapDatum[] {
  const { measure, stateNames, infos, counts, deaths, max, periodLabel, selected } = opts;
  return stateNames
    .map((name) => {
      const info: StateAggInfo =
        infos.get(name) ??
        {
          state: name,
          zone: "",
          risk: "Not assessed",
          riskApproved: "",
          verifiedTotal: 0,
          verified30d: 0,
          prior30d: 0,
          deaths: 0,
          injuries: 0,
          lastIncident: "",
        };
      const count = counts.get(name) ?? 0;
      const deathCount = deaths.get(name) ?? 0;
      let fill: string;
      let labelValue: string;
      let labelColor: string;
      let value: number;
      if (measure === "risk") {
        fill = RISK_COLORS[info.risk];
        labelValue = SHORT_RISK[info.risk] ?? info.risk;
        labelColor = labelColorForFill(fill);
        value = RISK_LEVELS.indexOf(info.risk);
      } else if (measure === "deaths") {
        fill = countFill(deathCount, max);
        labelValue = String(deathCount);
        labelColor = countLabelColor(deathCount, max);
        value = deathCount;
      } else {
        fill = countFill(count, max);
        labelValue = String(count);
        labelColor = countLabelColor(count, max);
        value = count;
      }
      return {
        name,
        value,
        fill,
        label: `${shortStateName(name)}\n${labelValue}`,
        labelColor,
        tooltip: stateDetailTooltip(info, count, deathCount, periodLabel),
        emphasizedBorder: name === selected ? GOLD : undefined,
        sortScore: measure === "risk" ? info.verifiedTotal : value,
      };
    })
    .sort((a, b) => b.sortScore - a.sortScore)
    .map((item) => ({
      name: item.name,
      value: item.value,
      fill: item.fill,
      label: item.label,
      labelColor: item.labelColor,
      tooltip: item.tooltip,
      emphasizedBorder: item.emphasizedBorder,
    }));
}

export interface LgaMapItem {
  name: string;
  count: number;
  deaths: number;
  area: number;
  labelPoint?: [number, number];
}

interface LabelPlacement {
  name: string;
  text: string;
  point: [number, number];
  priority: number;
}

function placeLabels(candidates: LabelPlacement[], width = 320, height = 280): Set<string> {
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  const shown = new Set<string>();
  const withPoint = candidates.filter((item) => Number.isFinite(item.point[0]) && Number.isFinite(item.point[1]));
  if (withPoint.length === 0) return new Set(candidates.map((item) => item.name));
  const xs = withPoint.map((item) => item.point[0]);
  const ys = withPoint.map((item) => item.point[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = 14;
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;
  for (const item of [...withPoint].sort((a, b) => b.priority - a.priority)) {
    const x = offsetX + (item.point[0] - minX) * scale;
    const y = offsetY + (maxY - item.point[1]) * scale;
    const lines = item.text.split("\n");
    const boxWidth = Math.max(...lines.map((line) => line.length)) * 4.6 + 6;
    const boxHeight = lines.length * 9.8 + 2;
    const rect = {
      left: x - boxWidth / 2,
      right: x + boxWidth / 2,
      top: y - boxHeight / 2,
      bottom: y + boxHeight / 2,
    };
    const overlaps = placed.some(
      (other) =>
        rect.left < other.right + 2 &&
        rect.right > other.left - 2 &&
        rect.top < other.bottom + 1 &&
        rect.bottom > other.top - 1,
    );
    if (!overlaps) {
      placed.push(rect);
      shown.add(item.name);
    }
  }
  return shown;
}

export function lgaMapOption(mapName: string, items: LgaMapItem[]): any {
  const max = Math.max(1, ...items.map((item) => item.count));
  const largeUnlabelled = new Set(
    [...items]
      .filter((item) => item.count === 0)
      .sort((a, b) => b.area - a.area)
      .slice(0, 3)
      .map((item) => item.name),
  );
  const base = mapBase(mapName);
  const candidates: LabelPlacement[] = [];
  for (const item of items) {
    if (item.count <= 0 && !largeUnlabelled.has(item.name)) continue;
    if (!item.labelPoint) continue;
    candidates.push({
      name: item.name,
      text: item.count > 0 ? `${item.name}\n${item.count}` : item.name,
      point: item.labelPoint,
      priority: item.count * 1e6 + item.area,
    });
  }
  const allowed = placeLabels(candidates);
  const data = items
    .map((item) => {
      const fill = countFill(item.count, max);
      const showLabel = item.count > 0 || largeUnlabelled.has(item.name);
      const label = item.count > 0 ? `${item.name}\n${item.count}` : item.name;
      return {
        name: item.name,
        value: item.count,
        area: item.area,
        labelShow: showLabel && (item.labelPoint ? allowed.has(item.name) : true),
        labelText: label,
        labelColor: countLabelColor(item.count, max),
        fill,
        tooltip: `<strong>${item.name}</strong><br/>Verified incidents: ${number(item.count)}<br/>Confirmed deaths: ${number(item.deaths)}`,
      };
    })
    .sort((a, b) => b.value - a.value || b.area - a.area);
  return {
    ...base,
    series: [
      {
        ...base.series[0],
        label: {
          show: false,
          fontFamily: FONT,
          fontSize: 8.5,
          fontWeight: 600,
          lineHeight: 10,
        },
        labelLayout: { hideOverlap: true },
        data: data.map((item) => ({
          name: item.name,
          value: item.value,
          tooltip: item.tooltip,
          label: {
            show: item.labelShow,
            ...labelStyle(item.labelColor),
            fontSize: 8.5,
            lineHeight: 10,
            formatter: item.labelText,
          },
          itemStyle: { areaColor: item.fill, borderColor: "#FFFFFF", borderWidth: 0.6 },
        })),
      },
    ],
  };
}

export function countLegendLabels(max: number): string[] {
  const safeMax = Math.max(0, Math.floor(max));
  const labels = COUNT_RAMP.map(() => null as { min: number; max: number } | null);
  const bucketFor = (value: number) => countFillIndex(value, Math.max(1, safeMax));
  if (safeMax <= 2000) {
    for (let value = 0; value <= safeMax; value += 1) {
      const bucket = bucketFor(value);
      const entry = labels[bucket];
      if (!entry) labels[bucket] = { min: value, max: value };
      else entry.max = value;
    }
  } else {
    for (let bucket = 0; bucket < COUNT_RAMP.length; bucket += 1) {
      if (bucket === 0) {
        labels[0] = { min: 0, max: 0 };
        continue;
      }
      const from =
        bucket === 1
          ? 1
          : Math.max(1, Math.ceil((safeMax * (bucket - 1)) / (COUNT_RAMP.length - 1)));
      const to =
        bucket === COUNT_RAMP.length - 1
          ? safeMax
          : Math.max(from, Math.ceil((safeMax * bucket) / (COUNT_RAMP.length - 1)) - 1);
      labels[bucket] = { min: from, max: to };
    }
  }
  return labels.map((entry) => {
    if (!entry) return "—";
    return entry.min === entry.max ? String(entry.min) : `${entry.min}–${entry.max}`;
  });
}

export function countLegendItems(max: number): { label: string; color: string }[] {
  if (max <= 1) {
    return [
      { label: "0", color: COUNT_RAMP[0] as string },
      { label: max === 1 ? "1" : "—", color: COUNT_RAMP[4] as string },
    ].filter((item) => item.label !== "—");
  }
  const labels = countLegendLabels(max);
  return COUNT_RAMP.map((color, index) => ({ label: labels[index] ?? "—", color })).filter(
    (item) => item.label !== "—",
  );
}

export function lgaFeaturesInfo(features: GeoFeature[]): { name: string; area: number }[] {
  return features.map((feature) => ({
    name: String(feature.properties.name ?? ""),
    area: Number(feature.properties.__area ?? 0),
  }));
}

export function riskLegend(): { label: string; color: string }[] {
  return RISK_LEVELS.map((level) => ({ label: level === "Medium-High" ? "Medium-High" : level, color: RISK_COLORS[level] }));
}

export const MAP_TEXT = { MUTED, NAVY, LINE };
