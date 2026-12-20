import { describe, expect, it } from "vitest";
import { nationalMapData, overviewRiskMapData } from "../../src/charts/maps";
import { STATE_NAMES } from "../../src/lib/geo";

describe("maps with no data", () => {
  it("still returns all 37 states with names and zero values when state aggregates are empty", () => {
    const risk = overviewRiskMapData(new Map(), STATE_NAMES, "");
    expect(risk).toHaveLength(37);
    expect(new Set(risk.map((item) => item.name))).toEqual(new Set(STATE_NAMES));
    expect(risk.every((item) => item.label.endsWith("\n0"))).toBe(true);

    const nationalRisk = nationalMapData({
      measure: "risk",
      stateNames: STATE_NAMES,
      infos: new Map(),
      counts: new Map(),
      deaths: new Map(),
      max: 0,
      periodLabel: "Last 30 days",
      selected: "",
    });
    expect(nationalRisk).toHaveLength(37);
    expect(nationalRisk.every((item) => item.label.endsWith("\n0"))).toBe(true);
    expect(nationalRisk.every((item) => item.fill === "#E9ECF2")).toBe(true);

    const nationalCounts = nationalMapData({
      measure: "incidents",
      stateNames: STATE_NAMES,
      infos: new Map(),
      counts: new Map(),
      deaths: new Map(),
      max: 0,
      periodLabel: "Last 30 days",
      selected: "",
    });
    expect(nationalCounts).toHaveLength(37);
    expect(nationalCounts.every((item) => item.label.endsWith("\n0"))).toBe(true);
  });
});
