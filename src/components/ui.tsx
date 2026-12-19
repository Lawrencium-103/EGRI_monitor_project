import type { ComponentChildren } from "preact";
import { STATE_NAMES } from "../lib/geo";

export interface PillItem {
  label: string;
  value: number;
  muted?: boolean;
  title?: string;
}

export function PillBars({ items, unit = "incidents" }: { items: PillItem[]; unit?: string }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  if (items.length === 0) return <p className="inline-empty">No verified incidents in this period</p>;
  return (
    <ul className="pill-bars" aria-label={`${unit} by row`}>
      {items.map((item) => {
        const width = item.value <= 0 ? 0 : Math.max(3, Math.round((item.value / max) * 1000) / 10);
        return (
          <li
            key={`${item.label}-${item.muted ? "m" : "r"}`}
            className={`pill-row ${item.muted ? "is-muted" : ""}`}
            title={item.title ?? `${item.label}: ${item.value} ${unit}`}
          >
            <span className="pill-label">{item.label}</span>
            <span className="pill-track" aria-hidden="true">
              <span className="pill-fill" style={{ width: `${width}%` }} />
            </span>
            <span className="pill-value">{item.value}</span>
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
