/**
 * A compact pole-of-inaccessibility implementation for GeoJSON polygons.
 * Based on the Mapbox polylabel algorithm (ISC licence).
 */
type Ring = [number, number][];

function pointToPolygonDistance(point: [number, number], polygon: Ring[]): number {
  let inside = false;
  let minDistSq = Infinity;
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[i] as [number, number];
      const b = ring[j] as [number, number];
      if (a[1] > point[1] !== b[1] > point[1] && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
      minDistSq = Math.min(minDistSq, segmentDistanceSq(point, a, b));
    }
  }
  return (inside ? 1 : -1) * Math.sqrt(minDistSq);
}

function segmentDistanceSq(p: [number, number], a: [number, number], b: [number, number]): number {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function polygonBounds(polygon: Ring[]): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const ring of polygon) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY];
}

interface Cell {
  x: number;
  y: number;
  h: number;
  d: number;
  max: number;
}

function createCell(x: number, y: number, h: number, polygon: Ring[]): Cell {
  const d = pointToPolygonDistance([x + h / 2, y + h / 2], polygon);
  return { x, y, h, d, max: d + h * Math.SQRT2 };
}

function compareCells(a: Cell, b: Cell): number {
  return b.max - a.max || b.d - a.d;
}

function getCentroidCell(polygon: Ring[]): Cell {
  let area = 0;
  let x = 0;
  let y = 0;
  const ring = polygon[0] ?? [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i] as [number, number];
    const b = ring[j] as [number, number];
    const f = a[0] * b[1] - b[0] * a[1];
    x += (a[0] + b[0]) * f;
    y += (a[1] + b[1]) * f;
    area += f * 3;
  }
  if (area === 0) return createCell((ring[0]?.[0] ?? 0), (ring[0]?.[1] ?? 0), 0, polygon);
  return createCell(x / area, y / area, 0, polygon);
}

export function polylabel(polygon: Ring[], precision = 0.002): [number, number] {
  const [minX, minY, maxX, maxY] = polygonBounds(polygon);
  const width = maxX - minX;
  const height = maxY - minY;
  const cellSize = Math.min(width, height);
  if (!Number.isFinite(cellSize) || cellSize === 0) return [minX, minY];
  let h = cellSize / 2;
  const queue: Cell[] = [];
  for (let x = minX; x < maxX; x += cellSize) {
    for (let y = minY; y < maxY; y += cellSize) {
      queue.push(createCell(x, y, h, polygon));
    }
  }
  let best = getCentroidCell(polygon);
  queue.sort(compareCells);
  while (queue.length) {
    const cell = queue.pop() as Cell;
    if (cell.d > best.d) best = cell;
    if (cell.max - best.d <= precision) continue;
    h = cell.h / 2;
    queue.push(createCell(cell.x, cell.y, h, polygon));
    queue.push(createCell(cell.x + h, cell.y, h, polygon));
    queue.push(createCell(cell.x, cell.y + h, h, polygon));
    queue.push(createCell(cell.x + h, cell.y + h, h, polygon));
    queue.sort(compareCells);
  }
  return [best.x + best.h / 2, best.y + best.h / 2];
}

export interface GeoFeature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: string;
    coordinates: any;
  };
}

export interface GeoCollection {
  type: "FeatureCollection";
  features: GeoFeature[];
}

export function polygonRings(feature: GeoFeature): Ring[] {
  const { type, coordinates } = feature.geometry;
  if (type === "Polygon") return coordinates as Ring[];
  if (type === "MultiPolygon") {
    const polygons = coordinates as Ring[][];
    return polygons[0] ?? [];
  }
  return [];
}

export function featureLabelPoint(feature: GeoFeature): [number, number] {
  const rings = polygonRings(feature);
  if (!rings.length) return [0, 0];
  return polylabel(rings, 0.0015);
}

export function polygonArea(polygon: Ring[]): number {
  const ring = polygon[0] ?? [];
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i] as [number, number];
    const b = ring[j] as [number, number];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(area / 2);
}

/** Approximate area in square degrees; used only to rank label priority. */
export function featureArea(feature: GeoFeature): number {
  const { type, coordinates } = feature.geometry;
  if (type === "Polygon") return polygonArea(coordinates as Ring[]);
  if (type === "MultiPolygon") {
    return (coordinates as Ring[][]).reduce((sum, polygon) => sum + polygonArea(polygon), 0);
  }
  return 0;
}
