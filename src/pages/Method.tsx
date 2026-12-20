import { CONFIG } from "../config";
import { metaMap, tabRows } from "../data/source";
import { downloadCsv } from "../lib/csvExport";
import { formatDay } from "../lib/dates";
import { Card } from "../components/ChartCard";
import { firstTabError } from "./shared";
import type { PageProps } from "./Overview";

const DEFINITIONS: [string, string][] = [
  ["Verified", "Marked Corroborated, Confirmed or Resolved by an EGRI analyst. Election Data contains verified rows only."],
  ["Status filter", "Verified shows every verified row. Confirmed only narrows the view to rows marked Confirmed or Resolved."],
  ["Deaths and injuries", "Confirmed figures only; reported figures are never used, and deaths are never inferred from other fields."],
  ["Risk level", "Approved by a named analyst, with the date shown. Risk comes only from agg_state and is never filtered."],
  ["Category group", "Violence, Intimidation, Misconduct, Information or Other. Detailed categories appear in table views."],
  ["LGA", "Shown 72 hours after an incident, unless hidden for safety. “Not recorded” incidents stay in totals but are not mapped."],
  ["Period", "Windows end on the sheet's as-of date in Africa/Lagos. “Since 1 Jul 2026” is a fixed window."],
  ["Trend", "Ordinary least squares linear fit with a 95% prediction band. Shown from 8 weeks with data. Not a forecast."],
  ["Concentration", "Top 5 states share and violent share divide by all verified incidents; deaths per incident uses confirmed deaths."],
  ["Media", "Public headlines only. Sheet aggregates cover 28 days for terms and 90 days for outlet coverage; other filters recompute from headlines."],
];

const SOURCES: [string, string, string][] = [
  ["EGRI monitors and fellows", "Field reports", "As received"],
  ["Premium Times", "News feed", "Hourly"],
  ["Daily Trust", "News feed", "Hourly"],
  ["ThisDay", "News feed", "Hourly"],
  ["CLEEN Foundation", "News feed", "Hourly"],
  ["INEC, police, states", "Statements", "As published"],
];

const GAPS = [
  "Coverage follows monitor presence; absence of a record is not evidence that no incident occurred.",
  "LGA is missing on early records and cannot be mapped.",
  "Headlines reflect outlet choices and are not a representative sample of public opinion.",
  "Counts are not population-adjusted; the sheet contains no state population denominators for per-capita rates.",
];

const FILTER_SCOPE: [string, string, string, string][] = [
  ["Overview · KPIs and most incidents", "Applied", "Applied", "Applied"],
  ["Overview · weekly and category group", "Ignored (full window since 1 Jul)", "Applied", "Applied"],
  ["States · risk map", "Not applied", "Not applied", "Not applied"],
  ["States · incident and death maps", "Applied", "National view", "Applied"],
  ["States · drill-down, LGAs, ranking, by zone", "Ignored (full window since 1 Jul)", "Applied", "Applied"],
  ["Patterns · all cards", "Ignored (full window since 1 Jul)", "Applied", "Applied"],
  ["Trends · all charts", "Ignored (full window since 1 Jul)", "Applied", "Applied"],
  ["Media · terms, themes, outlets, headlines", "Applied (sheet aggregates on default view)", "Applied", "Not applied"],
];

export function MethodPage({ dataset, asOf }: PageProps) {
  const bulletins = tabRows(dataset, "bulletins");
  const incidents = tabRows(dataset, "incidents");
  const states = tabRows(dataset, "stateAgg");
  const weekly = tabRows(dataset, "weekly");
  const bulletinsError = firstTabError(dataset, ["bulletins"]);
  const meta = metaMap(dataset);
  const dataVersion = (meta.get("data_version") ?? "").trim();
  const lastRun = (meta.get("run_finished_lagos") ?? "").trim();

  const sorted = [...bulletins].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const published = sorted.filter((row) => String(row.status).toLowerCase() === "published");
  const withdrawn = sorted.filter((row) => String(row.status).toLowerCase() === "withdrawn");
  const mailto = `mailto:${CONFIG.contactEmail}?subject=${encodeURIComponent(
    "EGRI Election Security Monitor correction",
  )}`;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">Bulletins and method</h1>
          <p className="page-sub">How the figures are made</p>
        </div>
        <p className="page-note">Verified records only</p>
      </div>

      <div className="method-top">
        <Card title="Bulletins" subtitle="Approved for release" className="method-bulletins">
          {bulletinsError ? (
            <p className="card-state" role="status">
              Data temporarily unavailable
            </p>
          ) : (
            <>
              {published.length === 0 ? (
                <p className="inline-empty">No bulletins yet.</p>
              ) : (
                <ol className="method-bulletin-list">
                  {published.map((row) => (
                    <li key={String(row.bulletin_id)} className="method-bulletin">
                      <p className="bulletin-id">
                        {String(row.bulletin_id)} · {formatDay(String(row.date))}
                      </p>
                      <h3 className="bulletin-heading">{String(row.title)}</h3>
                      {row.summary ? <p className="bulletin-summary">{String(row.summary)}</p> : null}
                    </li>
                  ))}
                </ol>
              )}
              {withdrawn.length > 0 ? (
                <div className="withdrawn-panel" role="note" aria-label="Withdrawn bulletins">
                  {withdrawn.map((row) => (
                    <div key={String(row.bulletin_id)} className="withdrawn-item">
                      <p className="withdrawn-meta">Withdrawn · {formatDay(String(row.date))}</p>
                      <p className="withdrawn-title">{String(row.title)}</p>
                      <p className="withdrawn-reason">{String(row.withdrawn_reason || "Withdrawn.")}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </Card>

        <Card title="Definitions" className="method-definitions">
          <dl className="definition-grid">
            {DEFINITIONS.map(([term, description]) => (
              <div key={term} className="definition-row">
                <dt>{term}</dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="method-bottom">
        <Card title="Sources" className="method-sources" subtitle="Snapshot metadata">
          <div className="snapshot-grid">
            <div className="snapshot-item">
              <span className="snapshot-key">Data as of</span>
              <span className="snapshot-value">{formatDay(asOf)}</span>
            </div>
            <div className="snapshot-item">
              <span className="snapshot-key">Data version</span>
              <span className="snapshot-value">{dataVersion || "—"}</span>
            </div>
            <div className="snapshot-item">
              <span className="snapshot-key">Sheet run finished</span>
              <span className="snapshot-value">{lastRun || "—"} WAT</span>
            </div>
            <div className="snapshot-item">
              <span className="snapshot-key">Refresh</span>
              <span className="snapshot-value">Every {CONFIG.refreshMinutes} min while open</span>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table compact-table sources-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Type</th>
                  <th scope="col">Update</th>
                </tr>
              </thead>
              <tbody>
                {SOURCES.map(([source, type, update]) => (
                  <tr key={source}>
                    <th scope="row">{source}</th>
                    <td>{type}</td>
                    <td>{update}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="source-note">Incident rows come from the public EGRI Election Data sheet. The dashboard is read only.</p>
        </Card>

        <Card title="Known gaps and downloads" className="method-gaps">
          <ul className="gap-list">
            {GAPS.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
          <div className="download-buttons">
            <button
              type="button"
              className="btn-outline"
              disabled={incidents.length === 0}
              onClick={() => downloadCsv("egri-incidents", incidents)}
            >
              Incidents CSV
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={states.length === 0}
              onClick={() => downloadCsv("egri-states", states)}
            >
              States CSV
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={weekly.length === 0}
              onClick={() => downloadCsv("egri-weekly", weekly)}
            >
              Weekly CSV
            </button>
          </div>
          <p className="method-links">
            <a className="text-link" href={mailto}>
              Report a correction
            </a>
          </p>
          <p className="attribution">
            LGA and state boundaries: GRID3 Nigeria (CC BY 4.0). State and LGA maps use the same boundary source.
          </p>
          <p className="attribution">
            Contact: <a className="text-link" href={mailto}>{CONFIG.contactEmail}</a>
          </p>
        </Card>
      </div>

      <Card title="How filters apply" subtitle="What each control changes, by view" className="method-scope">
        <div className="table-scroll">
          <table className="data-table compact-table scope-table">
            <thead>
              <tr>
                <th scope="col">View</th>
                <th scope="col">Period</th>
                <th scope="col">Geography</th>
                <th scope="col">Category &amp; status</th>
              </tr>
            </thead>
            <tbody>
              {FILTER_SCOPE.map(([view, period, geography, category]) => (
                <tr key={view}>
                  <th scope="row">{view}</th>
                  <td>{period}</td>
                  <td>{geography}</td>
                  <td>{category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="card-note">
          Risk levels are always taken from agg_state and never change with filters. Sheet-derived media aggregates
          apply on the default view; other views recompute from public headlines.
        </p>
      </Card>
    </>
  );
}
