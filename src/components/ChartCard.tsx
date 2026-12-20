import { useState } from "preact/hooks";
import type { ComponentChildren } from "preact";
import { EChart } from "./EChart";

export interface ChartTable {
  columns: string[];
  rows: (string | number)[][];
  caption?: string;
}

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  error?: string | null;
  emptyText?: string;
  option?: any | null;
  table?: ChartTable | null;
  height?: number;
  className?: string;
  chartClassName?: string;
  chartStyle?: Record<string, string | number>;
  ariaLabel?: string;
  onSelect?: (name: string) => void;
  toolbar?: ComponentChildren;
  children?: ComponentChildren;
  footer?: ComponentChildren;
  testId?: string;
  isLoading?: boolean;
  isEmpty?: boolean;
}

export function DataTable({ table }: { table: ChartTable }) {
  return (
    <div className="table-scroll chart-table-wrap">
      <table className="data-table">
        {table.caption ? <caption className="sr-only">{table.caption}</caption> : null}
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Shared card for every chart: title, small subtitle, card-level error state,
 * empty state, and the required "View as table" toggle.
 */
export function ChartCard({
  title,
  subtitle,
  error,
  emptyText,
  option,
  table,
  height,
  className,
  chartClassName,
  chartStyle,
  ariaLabel,
  onSelect,
  toolbar,
  children,
  footer,
  testId,
  isLoading,
  isEmpty: isEmptyProp,
}: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const hasTable = Boolean(table && table.rows.length > 0);
  const hasChart = option != null;
  const hasCustom = children != null && children !== false;
  const isEmpty = !error && !isLoading && (isEmptyProp ?? (!hasChart && !hasCustom));
  return (
    <section className={`card chart-card ${className ?? ""}`} data-testid={testId}>
      <header className="card-head">
        <h2 className="card-title">{title}</h2>
        {subtitle ? <p className="card-sub">{subtitle}</p> : null}
      </header>
      {toolbar ? <div className="card-toolbar">{toolbar}</div> : null}
      {error ? (
        <div className="card-state" role="status">
          Data temporarily unavailable
        </div>
      ) : isLoading ? (
        <div className="chart-skeleton" aria-live="polite">
          <span className="sr-only">Loading chart…</span>
          <span className="skeleton-bar skeleton-bar-a" aria-hidden="true" />
          <span className="skeleton-bar skeleton-bar-b" aria-hidden="true" />
          <span className="skeleton-bar skeleton-bar-c" aria-hidden="true" />
          <span className="skeleton-bar skeleton-bar-d" aria-hidden="true" />
          <span className="skeleton-bar skeleton-bar-e" aria-hidden="true" />
        </div>
      ) : isEmpty ? (
        <div className="card-state">{emptyText ?? "No verified incidents in this period"}</div>
      ) : showTable && table ? (
        <DataTable table={table} />
      ) : option ? (
        <EChart
          option={option}
          ariaLabel={ariaLabel ?? title}
          className={chartClassName}
          style={height ? { height: `${height}px` } : chartStyle}
          onSelect={onSelect}
        />
      ) : (
        <div className="chart-custom">{children}</div>
      )}
      {footer ? <div className="card-foot">{footer}</div> : null}
      {!error && !isLoading && !isEmpty && hasTable ? (
        <div className="card-tools">
          <button
            type="button"
            className="link-btn table-toggle"
            aria-pressed={showTable}
            onClick={() => setShowTable((value) => !value)}
          >
            {showTable ? "View as chart" : "View as table"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function Card({
  title,
  subtitle,
  children,
  className,
  testId,
  right,
}: {
  title: string;
  subtitle?: string;
  children: ComponentChildren;
  className?: string;
  testId?: string;
  right?: ComponentChildren;
}) {
  return (
    <section className={`card ${className ?? ""}`} data-testid={testId}>
      <header className="card-head">
        <h2 className="card-title">{title}</h2>
        {subtitle ? <p className="card-sub">{subtitle}</p> : null}
        {right ? <div className="card-head-right">{right}</div> : null}
      </header>
      {children}
    </section>
  );
}
