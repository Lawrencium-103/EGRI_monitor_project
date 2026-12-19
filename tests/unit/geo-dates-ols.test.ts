import { describe, expect, it } from "vitest";
import { ols, tCritical95 } from "../../src/lib/ols";
import { canonicalStateName, keyOf, lgaKey, zoneOfState } from "../../src/lib/geo";
import {
  addDays,
  diffDays,
  formatDay,
  formatDayShort,
  formatMonth,
  minutesSinceLagos,
  mondayOf,
  normalizeDate,
  parseLagosTimestamp,
  todayLagos,
} from "../../src/lib/dates";

describe("OLS trend and prediction band", () => {
  it("recovers an exact line and collapses the prediction interval", () => {
    const fit = ols([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
      { x: 4, y: 9 },
    ]);
    expect(fit).not.toBeNull();
    expect(fit?.slope).toBeCloseTo(2, 12);
    expect(fit?.intercept).toBeCloseTo(1, 12);
    expect(fit?.r2).toBeCloseTo(1, 12);
    expect(fit?.predict(10)).toBeCloseTo(21, 12);
    expect(fit?.predictionInterval(10)[0]).toBeCloseTo(21, 10);
    expect(fit?.predictionInterval(10)[1]).toBeCloseTo(21, 10);
  });

  it("matches known least-squares values and a symmetric interval", () => {
    const fit = ols([
      { x: 1, y: 1 },
      { x: 2, y: 3 },
      { x: 3, y: 2 },
      { x: 4, y: 5 },
    ]);
    expect(fit?.slope).toBeCloseTo(1.1, 12);
    expect(fit?.intercept).toBeCloseTo(0, 12);
    expect(fit?.r2).toBeCloseTo(1 - 2.7 / 8.75, 12);
    expect(fit?.sigma).toBeCloseTo(Math.sqrt(1.35), 12);
    const [low, high] = fit?.predictionInterval(2) ?? [0, 0];
    expect((low + high) / 2).toBeCloseTo(2.2, 12);
    expect(high).toBeGreaterThan(low);
  });

  it("returns null for too few points or zero x variance", () => {
    expect(ols([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBeNull();
    expect(ols([{ x: 1, y: 0 }, { x: 1, y: 2 }, { x: 1, y: 4 }])).toBeNull();
  });

  it("uses a t critical value and a normal fallback for large samples", () => {
    expect(tCritical95(0)).toBe(0);
    expect(tCritical95(1)).toBe(12.706);
    expect(tCritical95(100)).toBe(1.96);
  });
});

describe("LGA and state name normalisation", () => {
  it("normalises punctuation, case and spacing for LGA joins", () => {
    expect(lgaKey("Port Harcourt")).toBe("portharcourt");
    expect(lgaKey("Port-Harcourt")).toBe(lgaKey("Port Harcourt"));
    expect(lgaKey("Obio/Akpor")).toBe(lgaKey("Obio Akpor"));
    expect(lgaKey("  OBIO-AKPOR ")).toBe("obioakpor");
    expect(lgaKey("not-recorded")).not.toBe("");
  });

  it("canonicalises state aliases and derives zones", () => {
    expect(canonicalStateName("Fct")).toBe("FCT");
    expect(canonicalStateName("Federal Capital Territory")).toBe("FCT");
    expect(canonicalStateName("abuja")).toBe("FCT");
    expect(canonicalStateName("delta")).toBe("Delta");
    expect(canonicalStateName("Akwa-Ibom")).toBe("Akwa Ibom");
    expect(zoneOfState("Delta")).toBe("South-South");
    expect(zoneOfState("Nasarawa")).toBe("North-Central");
    expect(keyOf("North-West")).toBe("northwest");
  });
});

describe("date handling in Africa/Lagos", () => {
  it("rolls the Lagos calendar day at 23:00 UTC, not at browser midnight", () => {
    expect(todayLagos(new Date("2026-12-19T22:59:00Z"))).toBe("2026-12-19");
    expect(todayLagos(new Date("2026-12-19T23:00:00Z"))).toBe("2026-12-20");
    expect(todayLagos(new Date("2026-12-19T23:30:00Z"))).toBe("2026-12-20");
  });

  it("normalises ISO, slash, month-name and serial dates without shifting the day", () => {
    expect(normalizeDate("2026-12-18")).toBe("2026-12-18");
    expect(normalizeDate("2026-12-18T23:30:00-05:00")).toBe("2026-12-18");
    expect(normalizeDate("12/18/2026")).toBe("2026-12-18");
    expect(normalizeDate("18 Dec 2026")).toBe("2026-12-18");
    expect(normalizeDate("18-December-2026")).toBe("2026-12-18");
    expect(normalizeDate(46374)).toBe("2026-12-18");
    expect(normalizeDate("not a date")).toBe("");
    expect(normalizeDate("")).toBe("");
    expect(normalizeDate(null)).toBe("");
  });

  it("parses Lagos wall-clock timestamps and computes minutes since run", () => {
    const stamp = parseLagosTimestamp("2026-12-19 16:32");
    expect(stamp).toEqual({
      date: "2026-12-19",
      time: "16:32",
      label: "19 Dec 2026, 16:32 WAT",
      iso: "2026-12-19T16:32:00+01:00",
    });
    expect(minutesSinceLagos(stamp, new Date("2026-12-19T16:00:00Z"))).toBe(28);
    expect(minutesSinceLagos(stamp, new Date("2026-12-19T14:00:00Z"))).toBe(0);
    expect(minutesSinceLagos(null)).toBeNull();
    expect(parseLagosTimestamp("")).toBeNull();
    expect(parseLagosTimestamp("2026-12-19")).toMatchObject({ date: "2026-12-19", iso: "2026-12-19T00:00:00+01:00" });
  });

  it("adds and subtracts calendar days, weekdays and formats labels in fixed zones", () => {
    expect(addDays("2026-12-19", -29)).toBe("2026-11-20");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-19", "2027-01-16")).toBe(28);
    expect(mondayOf("2026-07-01")).toBe("2026-06-29");
    expect(mondayOf("2026-07-05")).toBe("2026-06-29");
    expect(mondayOf("2026-07-06")).toBe("2026-07-06");
    expect(formatDay("2026-12-19")).toBe("19 Dec 2026");
    expect(formatDayShort("2026-12-19")).toBe("19 Dec");
    expect(formatMonth("2026-07")).toBe("Jul 2026");
    expect(formatDay("invalid")).toBe("");
  });
});
