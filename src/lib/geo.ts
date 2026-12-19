import stateData from "../../shared/ng-states.json";

export interface StateInfo {
  name: string;
  zone: string;
}

export const STATES: StateInfo[] = stateData.states;
export const STATE_NAMES = STATES.map((state) => state.name);
export const ZONES = ["North-Central", "North-East", "North-West", "South-East", "South-South", "South-West"];

export function keyOf(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

const canonicalState = new Map(STATES.map((state) => [keyOf(state.name), state.name]));
canonicalState.set("fct", "FCT");
canonicalState.set("federalcapitalterritory", "FCT");
canonicalState.set("abuja", "FCT");

export function canonicalStateName(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  return canonicalState.get(keyOf(raw)) ?? raw;
}

export const ZONE_BY_STATE = new Map(STATES.map((state) => [state.name, state.zone]));

export function zoneOfState(value: unknown): string {
  const state = canonicalStateName(value);
  return ZONE_BY_STATE.get(state) ?? "";
}

/** Normalises an LGA name so "Port Harcourt" matches "Port-Harcourt" and "Obio/Akpor" matches "Obio Akpor". */
export function lgaKey(value: unknown): string {
  return keyOf(value);
}

export const STATE_BY_KEY = new Map(STATES.map((state) => [keyOf(state.name), state]));
