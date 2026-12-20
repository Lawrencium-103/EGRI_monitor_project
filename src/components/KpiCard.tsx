import { number, signed } from "../lib/format";
import { Ring } from "./ui";

export interface KpiCardProps {
  title: string;
  value: number;
  denominator?: number;
  change: number | null;
  changeLabel: string;
  ring?: { fraction: number; color?: string; label: string };
  series?: number[];
  accent?: string;
  note?: string;
  error?: string | null;
  testId?: string;
}

function KpiSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  if (values.every((value) => value === 0)) return null;
  const width = 160;
  const height = 30;
  const pad = 3;
  const max = Math.max(1, ...values);
  const step = (width - pad * 2) / (values.length - 1);
  const points = values.map((value, index) => {
    const x = pad + index * step;
    const y = height - pad - (Math.max(0, value) / max) * (height - pad * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width - pad} ${height - pad} L${pad} ${height - pad} Z`;
  const last = points[points.length - 1];
  return (
    <svg
      className="kpi-spark"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d={area} fill={color} opacity="0.09" />
      <path d={line} fill="none" stroke={color} stroke-width="1.6" vector-effect="non-scaling-stroke" />
      {last ? <circle cx={last[0]} cy={last[1]} r="2.2" fill={color} /> : null}
    </svg>
  );
}

export function KpiCard({
  title,
  value,
  denominator,
  change,
  changeLabel,
  ring,
  series,
  accent = "#1F3A76",
  note,
  error,
  testId,
}: KpiCardProps) {
  const tone = change === null ? "flat" : change > 0 ? "up" : change < 0 ? "down" : "flat";
  return (
    <article className="card kpi-card" data-testid={testId} title={note}>
      <h2 className="kpi-title">{title}</h2>
      {error ? (
        <p className="card-state kpi-state" role="status">
          Data temporarily unavailable
        </p>
      ) : (
        <>
          <div className="kpi-body">
            <div className="kpi-main">
              <p className="kpi-value">
                {number(value)}
                {denominator !== undefined ? <span className="kpi-denom"> / {denominator}</span> : null}
              </p>
              {change !== null ? (
                <p className={`kpi-change tone-${tone}`}>
                  <span className="kpi-delta">{signed(change)}</span> {changeLabel}
                </p>
              ) : null}
            </div>
            {ring ? (
              <Ring fraction={ring.fraction} color={ring.color ?? "#1F3A76"} label={ring.label} size={44} stroke={5} />
            ) : null}
          </div>
          {series ? <KpiSparkline values={series} color={accent} /> : null}
        </>
      )}
    </article>
  );
}
