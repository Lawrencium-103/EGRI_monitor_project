import type { ComponentChildren } from "preact";
import { formatDay, formatDayShort } from "../lib/dates";
import { resolvePeriod, type Filters } from "../lib/filters";
import { number } from "../lib/format";
import { STATE_NAMES } from "../lib/geo";

export interface PillItem {
  label: string;
  value: number;
  muted?: boolean;
  title?: string;
}

export function PillBars({
  items,
  unit = "incidents",
  total,
}: {
  items: PillItem[];
  unit?: string;
  total?: number;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const showShare = total !== undefined && total > 0;
  if (items.length === 0) return <p className="inline-empty">No verified incidents in this period</p>;
  return (
    <ul className={`pill-bars ${showShare ? "has-share" : ""}`} aria-label={`${unit} by row`}>
      {items.map((item) => {
        const width = item.value <= 0 ? 0 : Math.max(3, Math.round((item.value / max) * 1000) / 10);
        const share = showShare ? `${Math.round((item.value / (total as number)) * 100)}%` : "";
        return (
          <li
            key={`${item.label}-${item.muted ? "m" : "r"}`}
            className={`pill-row ${item.muted ? "is-muted" : ""}`}
            title={item.title ?? `${item.label}: ${item.value} ${unit}${showShare ? ` (${share})` : ""}`}
          >
            <span className="pill-label">{item.label}</span>
            <span className="pill-track" aria-hidden="true">
              <span className="pill-fill" style={{ width: `${width}%` }} />
            </span>
            <span className="pill-value">{item.value}</span>
            {showShare ? <span className="pill-share">{share}</span> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function Ring({
  fraction,
  size = 48,
  stroke = 5,
  color = "#1F3A76",
  label,
  children,
}: {
  fraction: number;
  size?: number;
  stroke?: number;
  color?: string;
  label: string;
  children?: ComponentChildren;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, fraction));
  const dash = circumference * clamped;
  return (
    <span className="ring" style={{ width: `${size}px`, height: `${size}px` }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" focusable="false">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#E9ECF2" stroke-width={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          stroke-width={stroke}
          stroke-linecap="round"
          stroke-dasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children ? <span className="ring-center">{children}</span> : null}
    </span>
  );
}

export function RiskPill({ level }: { level: string }) {
  const slug = level.toLowerCase().replace(/[^a-z]+/g, "-");
  return <span className={`risk-pill risk-${slug}`}>{level}</span>;
}

export function ToggleGroup<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="toggle-group" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`toggle-pill ${value === option.value ? "is-active" : ""}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function StateJumpSelect({
  value,
  onChange,
  label = "Select a state",
  placeholder = "Select a state…",
}: {
  value: string;
  onChange: (state: string) => void;
  label?: string;
  placeholder?: string;
}) {
  return (
    <label className="select-field jump-select">
      <span className="select-label">{label}</span>
      <select
        className="select-input"
        value={value}
        aria-label={label}
        onChange={(event) => {
          const next = (event.currentTarget as HTMLSelectElement).value;
          if (next) onChange(next);
        }}
      >
        <option value="">{placeholder}</option>
        {STATE_NAMES.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </select>
    </label>
  );
}

export function StateSelect({
  value,
  onChange,
  label = "State",
}: {
  value: string;
  onChange: (state: string) => void;
  label?: string;
}) {
  return (
    <label className="select-field jump-select">
      <span className="select-label">{label}</span>
      <select
        className="select-input"
        value={value}
        aria-label={label}
        onChange={(event) => onChange((event.currentTarget as HTMLSelectElement).value)}
      >
        {STATE_NAMES.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ScopeBar({
  filters,
  asOf,
  count,
  unit = "verified incidents in scope",
  periodNote,
  categoryNote,
  statusNote,
}: {
  filters: Filters;
  asOf: string;
  count?: number;
  unit?: string;
  periodNote?: string;
  categoryNote?: string;
  statusNote?: string;
}) {
  const range = resolvePeriod(filters, asOf);
  const geography =
    filters.geography.type === "nigeria"
      ? "Nigeria"
      : filters.geography.type === "zone"
        ? filters.geography.value
        : filters.geography.value;
  return (
    <div className="scope-bar" role="note" aria-label="Current analysis scope">
      <span className="scope-chip">
        <span className="scope-key">Geography</span>
        <span className="scope-val">{geography}</span>
      </span>
      <span className="scope-chip">
        <span className="scope-key">Period</span>
        <span className="scope-val">
          {range.label} · {formatDayShort(range.from)} to {formatDay(range.to)}
        </span>
        {periodNote ? <span className="scope-note">{periodNote}</span> : null}
      </span>
      <span className="scope-chip">
        <span className="scope-key">Category</span>
        <span className="scope-val">{filters.category === "all" ? "All groups" : filters.category}</span>
        {categoryNote ? <span className="scope-note">{categoryNote}</span> : null}
      </span>
      <span className="scope-chip">
        <span className="scope-key">Status</span>
        <span className="scope-val">{filters.status === "confirmed" ? "Confirmed only" : "Verified"}</span>
        {statusNote ? <span className="scope-note">{statusNote}</span> : null}
      </span>
      <span className="scope-chip scope-chip-end">
        <span className="scope-key">Data as of</span>
        <span className="scope-val">{formatDay(asOf)}</span>
        {count !== undefined ? (
          <span className="scope-count">
            {number(count)} {unit}
          </span>
        ) : null}
      </span>
    </div>
  );
}

export function ScaleLegend({ label, max }: { label: string; max?: string }) {
  return (
    <div className="scale-legend" aria-label={label}>
      <span className="scale-label">{label}</span>
      <span className="scale-ramp" aria-hidden="true">
        {["#E3E8F1", "#C9D3E8", "#8EA3CF", "#4D69A8", "#1F3A76"].map((color) => (
          <span key={color} style={{ backgroundColor: color }} />
        ))}
      </span>
      <span className="scale-range">{max ?? "low → high"}</span>
    </div>
  );
}

export function Notice({ children }: { children: ComponentChildren }) {
  return (
    <p className="notice" role="status">
      {children}
    </p>
  );
}

export function MapLegend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="map-legend" aria-label="Map legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className="legend-swatch" style={{ backgroundColor: item.color }} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
