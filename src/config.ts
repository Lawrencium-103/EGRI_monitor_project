export const CONFIG = {
  sheetId: "1eyJxC8BqfKKeF0YxNr0-dK7fmeWyim3UjEJq48JWmTo",
  apiKey: import.meta.env.VITE_SHEETS_API_KEY ?? "",
  refreshMinutes: 15,
  staleAfterMinutes: 180,
  pollingDates: [
    { label: "Presidential", date: "2027-01-16" },
    { label: "Governorship", date: "2027-02-06" },
  ],
  timezone: "Africa/Lagos",
  contactEmail: "info@egrinstiute.org",
  siteUrl: "https://dashboard.egrinstiute.org",
  dataSource: String(import.meta.env.VITE_DATA_SOURCE ?? ""),
  sampleSince: "2026-07-01",
} as const;

export const CATEGORY_GROUPS = ["Violence", "Intimidation", "Misconduct", "Information", "Other"] as const;
export const RISK_LEVELS = ["Not assessed", "Low", "Medium", "Medium-High", "High", "Critical"] as const;

export type CategoryGroup = (typeof CATEGORY_GROUPS)[number];
export type RiskLevel = (typeof RISK_LEVELS)[number];
