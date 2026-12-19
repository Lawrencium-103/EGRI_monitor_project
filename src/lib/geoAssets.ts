import { echarts } from "../charts/echarts";
import { canonicalStateName, keyOf } from "./geo";
import { featureArea, featureLabelPoint, type GeoCollection, type GeoFeature } from "./polylabel";

const base = import.meta.env.BASE_URL || "./";

export const STATES_MAP_NAME = "egri-nigeria-states";

let statesPromise: Promise<GeoCollection> | null = null;
let lgasPromise: Promise<GeoCollection> | null = null;
let statesRegistered = false;

function withLabelPoints(features: GeoFeature[], nameOf: (feature: GeoFeature) => string): GeoCollection {
  return {
    type: "FeatureCollection",
    features: features.map((feature) => {
      const name = nameOf(feature);
      return {
        ...feature,
        properties: {
          ...feature.properties,
          name,
          cp: featureLabelPoint(feature),
        },
      };
    }),
  };
}

/**
 * State boundaries are small enough to load with the first map view. The
 * label anchor (properties.cp) is the pole of inaccessibility, not a centroid.
 */
export function loadStatesGeo(): Promise<GeoCollection> {
  if (!statesPromise) {
    statesPromise = fetch(`${base}geo/states.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`States boundaries failed (${response.status})`);
        return response.json() as Promise<GeoCollection>;
      })
      .then((geo) =>
        withLabelPoints(
          geo.features.map((feature) => ({
            ...feature,
            properties: { ...feature.properties, name: canonicalStateName(feature.properties.name) },
          })),
          (feature) => String(feature.properties.name ?? ""),
        ),
      )
      .catch((error) => {
        statesPromise = null;
        throw error;
      });
  }
  return statesPromise;
}

/** Returns state boundaries after registering them with ECharts once. */
export function ensureStatesMap(): Promise<GeoCollection> {
  return loadStatesGeo().then((geo) => {
    if (!statesRegistered) {
      echarts.registerMap(STATES_MAP_NAME, geo as any);
      statesRegistered = true;
    }
    return geo;
  });
}

function loadAllLgas(): Promise<GeoCollection> {
  if (!lgasPromise) {
    lgasPromise = fetch(`${base}geo/lgas.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`LGA boundaries failed (${response.status})`);
        return response.json() as Promise<GeoCollection>;
      })
      .catch((error) => {
        lgasPromise = null;
        throw error;
      });
  }
  return lgasPromise;
}

/** LGA boundaries are fetched only when the States page needs a drill-down. */
export function loadStateLgasGeo(state: string): Promise<GeoCollection> {
  const target = canonicalStateName(state);
  return loadAllLgas().then((geo) => {
    const features = geo.features
      .filter((feature) => canonicalStateName(feature.properties.state) === target)
      .map((feature) => ({
        ...feature,
        properties: { ...feature.properties, __area: featureArea(feature) },
      }));
    return withLabelPoints(features, (feature) => String(feature.properties.lga ?? ""));
  });
}

export function registerLgaMap(state: string, geo: GeoCollection): string {
  const mapName = `egri-lgas-${keyOf(state)}`;
  echarts.registerMap(mapName, geo as any);
  return mapName;
}
