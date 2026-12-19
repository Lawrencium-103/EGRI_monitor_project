import { CONFIG } from "../config";
import { tabRows } from "../data/source";
import { downloadCsv } from "../lib/csvExport";
import { formatDay } from "../lib/dates";
import { Card } from "../components/ChartCard";
import { firstTabError } from "./shared";
import type { PageProps } from "./Overview";

const DEFINITIONS: [string, string][] = [
  ["Verified", "Marked Corroborated, Confirmed or Resolved by an EGRI analyst."],
  ["Deaths and injuries", "Confirmed figures only; reported figures are never used."],
  ["Risk level", "Approved by a named analyst, with the date shown."],
  ["LGA", "Shown 72 hours after an incident, unless hidden for safety."],
  ["Trend", "Linear fit with a 95% prediction range. Not a forecast."],
  ["Media", "Public headlines only."],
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
  "Coverage follows monitor presence.",
  "LGA missing on early records.",
  "Headlines reflect outlet choices.",
];

export function MethodPage({ dataset }: PageProps) {
  const bulletins = tabRows(dataset, "bulletins");
  const incidents = tabRows(dataset, "incidents");
  const states = tabRows(dataset, "stateAgg");
  const weekly = tabRows(dataset, "weekly");
  const bulletinsError = firstTabError(dataset, ["bulletins"]);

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
                <p className="inline-empty">No bulletins published yet.</p>
              ) : (
                <ol className="method-bulletin-list">
                  {published.map((row) => (
                    <li key={String(row.bulletin_id)} className="method-bulletin">
                      <p className="bulletin-id">
                        {String(row.bulletin_id)} · {formatDay(String(row.date))}
                      </p>
                      <h3 className="bulletin-heading">{String(row.title)}</h3>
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
        <Card title="Sources" className="method-sources">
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
    </>
  );
}
