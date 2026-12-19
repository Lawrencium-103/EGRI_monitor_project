import type { RiskLevel } from "../config";

export function number(value: unknown): string {
  const n = Number(value) || 0;
  return new Intl.NumberFormat("en-GB").format(n);
}

export function signed(value: number): string {
  const n = Number(value) || 0;
  if (n > 0) return `+${number(n)}`;
  if (n < 0) return `−${number(Math.abs(n))}`;
  return "0";
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function oneDecimal(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

export const RISK_COLORS: Record<RiskLevel, string> = {
  "Not assessed": "#E9ECF2",
  Low: "#F5E6B8",
  Medium: "#E9C46A",
  "Medium-High": "#D8893C",
  High: "#B5422E",
  Critical: "#6B1E2A",
};

export const RISK_TEXT: Record<RiskLevel, string> = {
  "Not assessed": "#5B6477",
  Low: "#111A2E",
  Medium: "#111A2E",
  "Medium-High": "#111A2E",
  High: "#FFFFFF",
  Critical: "#FFFFFF",
};

export const COUNT_RAMP = ["#E3E8F1", "#C9D3E8", "#8EA3CF", "#4D69A8", "#1F3A76"];
export const THEME_COLORS: Record<string, string> = {
  Violence: "#B5422E",
  INEC: "#1F3A76",
  "Vote buying": "#B08A2E",
  Disinformation: "#8EA3CF",
  Security: "#111A2E",
  Other: "#5B6477",
};

export function riskLevel(value: unknown): RiskLevel {
  const text = String(value ?? "").trim();
  if (
    text === "Not assessed" ||
    text === "Low" ||
    text === "Medium" ||
    text === "Medium-High" ||
    text === "High" ||
    text === "Critical"
  ) {
    return text;
  }
  return "Not assessed";
}

export function riskSlug(level: RiskLevel): string {
  return level.toLowerCase().replace(/[^a-z]+/g, "-");
}

export function countColor(value: number, max: number): string {
  if (!value) return COUNT_RAMP[0] as string;
  if (max <= 1) return COUNT_RAMP[4] as string;
  const index = Math.min(4, 1 + Math.floor((value / max) * 3.999));
  return COUNT_RAMP[index] as string;
}

export function shortStateName(state: string): string {
  const short: Record<string, string> = {
    "Akwa Ibom": "A. Ibom",
    "Cross River": "C. River",
  };
  return short[state] ?? state;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm;
}
