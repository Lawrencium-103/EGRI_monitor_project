import { useEffect, useRef } from "preact/hooks";
import type { JSX } from "preact";
import { echarts, prefersReducedMotion } from "../charts/echarts";

export interface EChartProps {
  option: any;
  ariaLabel: string;
  className?: string;
  style?: JSX.CSSProperties;
  onSelect?: (name: string) => void;
}

/**
 * Small ECharts wrapper that keeps one chart instance per mount, resizes with
 * its container, and exposes click handling for map drill-down.
 */
export function EChart({ option, ariaLabel, className, style, onSelect }: EChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ReturnType<typeof echarts.init> | null>(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const devicePixelRatio = typeof window === "undefined" ? 1 : Math.max(2, window.devicePixelRatio || 1);
    const chart = echarts.init(el, undefined, { renderer: "canvas", devicePixelRatio });
    chartRef.current = chart;
    (el as unknown as { __egriChart?: unknown }).__egriChart = chart;
    chart.on("click", (params: { name?: string }) => {
      if (params?.name) selectRef.current?.(String(params.name));
    });

    let frame = 0;
    const resize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (!chart.isDisposed()) chart.resize();
      });
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(el);
    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const reduced = prefersReducedMotion();
    const withMotion = (value: any): any => {
      if (!reduced || !value || typeof value !== "object") return value;
      if (Array.isArray(value)) return value.map(withMotion);
      const next: Record<string, any> = {};
      for (const [key, entry] of Object.entries(value)) {
        if (key === "animation" || key === "animationDuration" || key === "animationDurationUpdate" || key === "animationDelay") {
          continue;
        }
        if (key === "renderItem" && typeof entry === "function") {
          next[key] = entry;
        } else if (typeof entry === "function") {
          next[key] = entry;
        } else {
          next[key] = withMotion(entry);
        }
      }
      next.animation = false;
      return next;
    };
    chart.setOption(withMotion(option), { notMerge: true, lazyUpdate: false });
  }, [option]);

  return <div ref={containerRef} className={`echart ${className ?? ""}`} style={style} role="img" aria-label={ariaLabel} />;
}
