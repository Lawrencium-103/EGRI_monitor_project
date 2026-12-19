import Papa from "papaparse";
import type { Row } from "../data/schema";

export function csvText(rows: Row[], columns?: string[]): string {
  if (rows.length === 0) return "";
  const cols = columns ?? Object.keys(rows[0] ?? {});
  return Papa.unparse({
    fields: cols,
    data: rows.map((row) => cols.map((column) => row[column] ?? "")),
  });
}

export function downloadCsv(filename: string, rows: Row[], columns?: string[]): void {
  const csv = csvText(rows, columns);
  const blob = new Blob([`\uFEFF${csv}\n`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
