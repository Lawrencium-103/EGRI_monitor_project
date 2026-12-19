import { number, signed } from "../lib/format";
import { Ring } from "./ui";

export interface KpiCardProps {
  title: string;
  value: number;
  denominator?: number;
  change: number;
  changeLabel: string;
  ring?: { fraction: number; color?: string; label: string };
  error?: string | null;
  testId?: string;
}

export function KpiCard({ title, value, denominator, change, changeLabel, ring, error, testId }: KpiCardProps) {
  const tone = change > 0 ? "up" : change < 0 ? "down" : "flat";
  return (
    <article className="card kpi-card" data-testid={testId}>
      <h2 className="kpi-title">{title}</h2>
      {error ? (
        <p className="card-state kpi-state" role="status">
          Data temporarily unavailable
        </p>
      ) : (
        <div className="kpi-body">
          <div className="kpi-main">
            <p className="kpi-value">
              {number(value)}
              {denominator !== undefined ? <span className="kpi-denom"> / {denominator}</span> : null}
            </p>
            <p className={`kpi-change tone-${tone}`}>
              <span className="kpi-delta">{signed(change)}</span> {changeLabel}
            </p>
          </div>
          {ring ? (
            <Ring fraction={ring.fraction} color={ring.color ?? "#1F3A76"} label={ring.label} size={44} stroke={5} />
          ) : null}
        </div>
      )}
    </article>
  );
}
