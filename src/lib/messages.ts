export const DATA_NOT_AVAILABLE_TITLE = "Data not available yet";
export const NEEDS_UPDATE_TITLE = "Dashboard needs updating";

/** Wording from section 11 of the EGRI dashboard schema contract (v6.0). */
export const RUN_STATUS_NOTICES: Record<string, string> = {
  RUNNING: "A data run is in progress. Showing the data loaded before; try again in a few minutes.",
  HELD: "The verified count fell and ALLOW DROP was not given. Showing the earlier data.",
  FAILED: "A check failed; public tables were not written. Showing the earlier data.",
};

export function statusNotice(status: string): string {
  return RUN_STATUS_NOTICES[status.toUpperCase()] ?? "The latest data run is not OK. Showing the earlier data.";
}
