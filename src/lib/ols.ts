export interface Point {
  x: number;
  y: number;
}

export interface OlsResult {
  n: number;
  slope: number;
  intercept: number;
  r2: number;
  sxx: number;
  sigma: number;
  predict: (x: number) => number;
  predictionInterval: (x: number) => [number, number];
}

const T95: Record<number, number> = {
  1: 12.706,
  2: 4.303,
  3: 3.182,
  4: 2.776,
  5: 2.571,
  6: 2.447,
  7: 2.365,
  8: 2.306,
  9: 2.262,
  10: 2.228,
  11: 2.201,
  12: 2.179,
  13: 2.16,
  14: 2.145,
  15: 2.131,
  16: 2.12,
  17: 2.11,
  18: 2.101,
  19: 2.093,
  20: 2.086,
  21: 2.08,
  22: 2.074,
  23: 2.069,
  24: 2.064,
  25: 2.06,
  26: 2.056,
  27: 2.052,
  28: 2.048,
  29: 2.045,
  30: 2.042,
};

export function tCritical95(df: number): number {
  if (df <= 0) return 0;
  return T95[df] ?? 1.96;
}

/** Ordinary least squares with a 95% prediction interval for a new observation. */
export function ols(points: Point[]): OlsResult | null {
  const n = points.length;
  if (n < 3) return null;
  const xbar = points.reduce((sum, point) => sum + point.x, 0) / n;
  const ybar = points.reduce((sum, point) => sum + point.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  for (const point of points) {
    sxx += (point.x - xbar) ** 2;
    sxy += (point.x - xbar) * (point.y - ybar);
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  const intercept = ybar - slope * xbar;
  let sse = 0;
  let sst = 0;
  for (const point of points) {
    const fitted = intercept + slope * point.x;
    sse += (point.y - fitted) ** 2;
    sst += (point.y - ybar) ** 2;
  }
  const df = n - 2;
  const sigma = Math.sqrt(sse / df);
  const r2 = sst === 0 ? 0 : 1 - sse / sst;
  const t = tCritical95(df);
  return {
    n,
    slope,
    intercept,
    r2,
    sxx,
    sigma,
    predict: (x) => intercept + slope * x,
    predictionInterval: (x) => {
      const se = sigma * Math.sqrt(1 + 1 / n + (x - xbar) ** 2 / sxx);
      const centre = intercept + slope * x;
      return [centre - t * se, centre + t * se];
    },
  };
}
