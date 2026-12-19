import type { TabKey } from "../data/schema";
import type { Dataset } from "../data/source";
import { tabError } from "../data/source";
import { formatDay, formatDayShort } from "../lib/dates";
import type { ResolvedPeriod } from "../lib/filters";

export function firstTabError(dataset: Dataset, keys: TabKey[]): string | null {
  for (const key of keys) {
    const error = tabError(dataset, key);
    if (error) return error;
  }
  return null;
}

export function rangeSubtitle(range: ResolvedPeriod): string {
  return `${formatDayShort(range.from)} to ${formatDay(range.to)}`;
}

export function sinceLabel(since: string): string {
  return `Since ${formatDayShort(since)}`;
}
