import * as echarts from "echarts/core";
import { BarChart, CustomChart, LineChart, MapChart } from "echarts/charts";
import {
  GeoComponent,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from "echarts/components";
import { LabelLayout } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([
  BarChart,
  CustomChart,
  LineChart,
  MapChart,
  GeoComponent,
  GridComponent,
  LabelLayout,
  MarkLineComponent,
  TooltipComponent,
  CanvasRenderer,
]);

export { echarts };

export const FONT = "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif";
export const NAVY = "#1F3A76";
export const DEEP_NAVY = "#182C5B";
export const GOLD = "#E9C46A";
export const DARK_GOLD = "#B08A2E";
export const INK = "#111A2E";
export const MUTED = "#5B6477";
export const LINE = "#E4E7EE";
export const GRID_LINE = "#EEF1F6";
export const PAPER = "#FFFFFF";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const baseTextStyle = {
  fontFamily: FONT,
  color: MUTED,
  fontSize: 11,
};

export const tooltipBase = {
  backgroundColor: "#FFFFFF",
  borderColor: LINE,
  borderWidth: 1,
  padding: [8, 10] as [number, number],
  textStyle: { color: INK, fontFamily: FONT, fontSize: 12 },
  extraCssText: "border-radius:8px;box-shadow:0 2px 10px rgba(17,26,46,0.10);",
};

export function axisLabel(color = MUTED) {
  return { color, fontFamily: FONT, fontSize: 10.5 };
}

export function categoryAxis(extra: Record<string, unknown> = {}) {
  return {
    type: "category" as const,
    axisLine: { lineStyle: { color: LINE } },
    axisTick: { show: false },
    axisLabel: axisLabel(),
    ...extra,
  };
}

export function valueAxis(extra: Record<string, unknown> = {}) {
  return {
    type: "value" as const,
    minInterval: 1,
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: axisLabel(),
    splitLine: { lineStyle: { color: GRID_LINE } },
    ...extra,
  };
}

export function navyBarGradient(horizontal = false) {
  return new echarts.graphic.LinearGradient(horizontal ? 0 : 0, horizontal ? 0 : 0, horizontal ? 1 : 0, horizontal ? 0 : 1, [
    { offset: 0, color: horizontal ? "#2C4B8C" : "#2C4B8C" },
    { offset: 1, color: horizontal ? DEEP_NAVY : DEEP_NAVY },
  ]);
}
