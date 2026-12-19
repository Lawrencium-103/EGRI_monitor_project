const DAY = 86_400_000;

function utcDate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

export function todayLagos(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Normalises the date shapes Google Sheets and gviz can return without ever
 * shifting the calendar day through the browser timezone.
 */
export function normalizeDate(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = Date.UTC(1899, 11, 30) + Math.round(value) * DAY;
    return new Date(ms).toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  if (!text) return "";
  const isoMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slash) {
    const month = Number(slash[1]);
    const day = Number(slash[2]);
    return `${slash[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const dmy = text.match(/^(\d{1,2})[ -]([A-Za-z]{3,})[ -](\d{4})$/);
  if (dmy) {
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const dayText = dmy[1] ?? "";
    const monthText = dmy[2] ?? "";
    const year = dmy[3] ?? "";
    const month = months.indexOf(monthText.slice(0, 3).toLowerCase());
    if (month >= 0) {
      return `${year}-${String(month + 1).padStart(2, "0")}-${String(Number(dayText)).padStart(2, "0")}`;
    }
  }
  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return "";
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

export function mondayOf(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  const day = date.getUTCDay();
  return addDays(iso, day === 0 ? -6 : 1 - day);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function formatDay(iso: string): string {
  if (!isIsoDate(iso)) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utcDate(iso));
}

export function formatDayShort(iso: string): string {
  if (!isIsoDate(iso)) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
  }).format(utcDate(iso));
}

export function formatMonth(month: string): string {
  if (!/^\d{4}-\d{2}$/.test(month)) return month;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short", year: "numeric" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
}

export function formatMonthShort(month: string): string {
  if (!/^\d{4}-\d{2}$/.test(month)) return month;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
}

export function formatRange(from: string, to: string): string {
  return `${formatDayShort(from)} – ${formatDay(to)}`;
}

export interface LagosTimestamp {
  date: string;
  time: string;
  label: string;
  iso: string;
}

/** Parses "2026-12-19 16:32" (already Lagos local time) without a timezone shift. */
export function parseLagosTimestamp(value: unknown): LagosTimestamp | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/);
  if (!match) {
    const date = normalizeDate(text);
    if (!date) return null;
    return { date, time: "", label: formatDay(date), iso: `${date}T00:00:00+01:00` };
  }
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const time = `${String(match[4]).padStart(2, "0")}:${match[5]}`;
  return {
    date,
    time,
    label: `${formatDay(date)}, ${time} WAT`,
    iso: `${date}T${time}:00+01:00`,
  };
}

export function lagosNowMs(now: Date = new Date()): number {
  return now.getTime();
}

export function minutesSinceLagos(timestamp: LagosTimestamp | null, now: Date = new Date()): number | null {
  if (!timestamp) return null;
  const ms = Date.parse(timestamp.iso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round((now.getTime() - ms) / 60_000));
}
