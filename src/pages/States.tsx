import { useEffect, useState } from "preact/hooks";
import { CONFIG } from "../config";
import { tabRows } from "../data/source";
import type { Row } from "../data/schema";
import { filterIncidents, resolvePeriod } from "../lib/filters";
import { addDays, formatDay } from "../lib/dates";
import {
  incidentsForScope,
  lgaSeries,
  sortStateRanking,
  stateRanking,
  stateScope,
  zoneTotals,
  type SortKey,
} from "../lib/derive";
import { number } from "../lib/format";
import { STATE_NAMES, canonicalStateName, lgaKey, zoneOfState } from "../lib/geo";
import {
  ensureStatesMap,
  loadStateLgasGeo,
  registerLgaMap,
  STATES_MAP_NAME,
} from "../lib/geoAssets";
import type { GeoCollection } from "../lib/polylabel";
import {
  countLegendItems,
  lgaMapOption,
  nationalMapData,
  riskLegend,
  stateAggInfo,
  stateMapOption,
  type LgaMapItem,
} from "../charts/maps";
import { Card, ChartCard, DataTable } from "../components/ChartCard";
import { EChart } from "../components/EChart";
import { MapLegend, PillBars, RiskPill, ScopeBar, StateJumpSelect, ToggleGroup } from "../components/ui";
import { firstTabError } from "./shared";
import type { PageProps } from "./Overview";

type Measure = "risk" | "incidents" | "deaths";

function countMap(rows: Row[], field: "count" | "deaths" = "count"): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const state = canonicalStateName(row.state);
    if (!state) continue;
    const value = field === "deaths" ? Number(row.confirmed_deaths) || 0 : 1;
    map.set(state, (map.get(state) ?? 0) + value);
  }
  return map;
}

function sumDeaths(rows: Row[]): number {
  return rows.reduce((sum, row) => sum + (Number(row.confirmed_deaths) || 0), 0);
}

function inLast30(row: Row, asOf: string): boolean {
  const date = String(row.date_lagos ?? "");
  return date >= addDays(asOf, -29) && date <= asOf;
}

export function StatesPage({ dataset, filters, asOf, onSelectState }: PageProps) {
  const incidents = tabRows(dataset, "incidents");
  const stateAgg = tabRows(dataset, "stateAgg");
  const riskHistory = tabRows(dataset, "riskHistory");
  const incidentsError = firstTabError(dataset, ["incidents"]);
  const stateAggError = firstTabError(dataset, ["stateAgg"]);
  const range = resolvePeriod(filters, asOf);
  const selected =
    filters.geography.type === "state"
      ? filters.geography.value
      : filters.geography.type === "nigeria"
        ? "Delta"
        : "";
  const since = CONFIG.sampleSince;

  const [measure, setMeasure] = useState<Measure>("risk");
  const [statesReady, setStatesReady] = useState(false);
  const [statesGeoError, setStatesGeoError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    ensureStatesMap()
      .then(() => {
        if (alive) setStatesReady(true);
      })
      .catch((error) => {
        console.error("[EGRI] State boundaries could not be loaded", error);
        if (alive) setStatesGeoError("State boundaries could not be loaded");
      });
    return () => {
      alive = false;
    };
  }, []);

  const [lgaGeo, setLgaGeo] = useState<GeoCollection | null>(null);
  const [lgaMapName, setLgaMapName] = useState("");
  const [lgaLoading, setLgaLoading] = useState(false);
  const [lgaError, setLgaError] = useState<string | null>(null);
  const [showLgaTable, setShowLgaTable] = useState(false);

  useEffect(() => {
    if (!selected) {
      setLgaGeo(null);
      setLgaMapName("");
      setLgaError(null);
      setLgaLoading(false);
      setShowLgaTable(false);
      return;
    }
    let alive = true;
    setLgaLoading(true);
    setLgaError(null);
    setLgaGeo(null);
    setShowLgaTable(false);
    loadStateLgasGeo(selected)
      .then((geo) => {
        if (!alive) return;
        const name = registerLgaMap(selected, geo);
        setLgaMapName(name);
        setLgaGeo(geo);
        setLgaLoading(false);
      })
      .catch((error) => {
        console.error("[EGRI] LGA boundaries could not be loaded", error);
        if (alive) {
          setLgaError("LGA boundaries could not be loaded");
          setLgaLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [selected]);

  const infos = stateAggInfo(stateAgg);

  const nationalRows = filterIncidents(incidents, filters, asOf, { ignoreGeography: true });
  const counts = countMap(nationalRows, "count");
  const deathsMap = countMap(nationalRows, "deaths");
  const maxCount = Math.max(0, ...counts.values());
  const maxDeaths = Math.max(0, ...deathsMap.values());
  const measureMax = measure === "deaths" ? maxDeaths : maxCount;

  const mapError = stateAggError ?? (measure === "risk" ? null : incidentsError);
  const nationalOption =
    statesReady && !mapError
      ? stateMapOption(
          STATES_MAP_NAME,
          nationalMapData({
            measure,
            stateNames: STATE_NAMES,
            infos,
            counts,
            deaths: deathsMap,
            max: measureMax,
            periodLabel: range.label,
            selected,
          }),
        )
      : null;
  const nationalTable = {
    columns: ["State", "Zone", "Risk level", `${range.label} incidents`, `${range.label} deaths`, "Verified (all time)"],
    rows: STATE_NAMES.map((state) => {
      const info = infos.get(state);
      return [
        state,
        info?.zone ?? "",
        info?.risk ?? "Not assessed",
        counts.get(state) ?? 0,
        deathsMap.get(state) ?? 0,
        info?.verifiedTotal ?? 0,
      ];
    }),
  };

  const measureLabel =
    measure === "risk"
      ? "Risk level by state · not filtered"
      : measure === "deaths"
        ? `Confirmed deaths by state · ${range.label}`
        : `Verified incidents by state · ${range.label}`;
  const legendItems =
    measure === "risk"
      ? riskLegend()
      : countLegendItems(measureMax);

  const sinceRows = incidentsForScope(incidents, filters, true, since, asOf);
  const selectedSinceRows = selected
    ? sinceRows.filter((row) => canonicalStateName(row.state) === selected)
    : [];

  const scope = stateScope(filters);
  const rankingBase = stateRanking(sinceRows, stateAgg, asOf, scope);
  const selectedRank = selected ? rankingBase.findIndex((row) => row.state === selected) + 1 : 0;
  const [showAllRanking, setShowAllRanking] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "verified",
    dir: "desc",
  });
  const sortedRanking = sortStateRanking(rankingBase, sort.key, sort.dir).slice(
    0,
    showAllRanking ? rankingBase.length : 10,
  );
  const toggleSort = (key: SortKey) => {
    setSort((previous) => {
      if (previous.key === key) return { key, dir: previous.dir === "asc" ? "desc" : "asc" };
      return { key, dir: key === "state" || key === "zone" ? "asc" : "desc" };
    });
  };
  const ariaSort = (key: SortKey): "ascending" | "descending" | "none" => {
    if (sort.key !== key) return "none";
    return sort.dir === "asc" ? "ascending" : "descending";
  };

  const zoneRows = zoneTotals(sinceRows).filter((row) => {
    if (filters.geography.type === "nigeria") return true;
    if (filters.geography.type === "zone") return row.zone === filters.geography.value;
    return row.zone === zoneOfState(filters.geography.value);
  });
  const hasZoneData = zoneRows.some((row) => row.count > 0);
  const zoneItems = hasZoneData ? zoneRows.map((row) => ({ label: row.zone, value: row.count })) : [];

  const geoLgas = lgaGeo ? lgaGeo.features.map((feature) => String(feature.properties.name ?? "")) : [];
  const lgaResult = lgaGeo && selected ? lgaSeries(selectedSinceRows, geoLgas) : null;
  const unmatchedKey = lgaResult?.unmatched.join("|") ?? "";
  useEffect(() => {
    if (dataset.mode === "sample" && unmatchedKey) {
      console.warn(`[EGRI sample] Unmatched LGA names in ${selected}: ${unmatchedKey}`);
    }
  }, [dataset.mode, selected, unmatchedKey]);

  const lgaByKey = new Map(
    (lgaResult?.rows ?? [])
      .filter((row) => row.key !== "__notrecorded__" && row.recorded)
      .map((row) => [lgaKey(row.lga), row]),
  );
  const lgaMapItems: LgaMapItem[] = (lgaGeo?.features ?? []).map((feature) => {
    const name = String(feature.properties.name ?? "");
    const match = lgaByKey.get(lgaKey(name));
    const cp = feature.properties.cp;
    return {
      name,
      count: match?.incidents ?? 0,
      deaths: match?.deaths ?? 0,
      area: Number(feature.properties.__area ?? 0),
      labelPoint:
        Array.isArray(cp) && Number.isFinite(Number(cp[0])) && Number.isFinite(Number(cp[1]))
          ? [Number(cp[0]), Number(cp[1])]
          : undefined,
    };
  });
  const lgaMax = Math.max(0, ...lgaMapItems.map((item) => item.count));
  const lgaOption =
    selected && lgaGeo && lgaMapName ? lgaMapOption(lgaMapName, lgaMapItems) : null;
  const lgaLegend = countLegendItems(lgaMax);
  const lgaTable = {
    columns: ["LGA", "Verified incidents", "Confirmed deaths"],
    rows: [...lgaMapItems]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .map((item) => [item.name, item.count, item.deaths]),
  };

  const lgaRows = lgaResult?.rows ?? [];
  const lgaBarItems = lgaRows.map((row) => ({
    label: row.lga,
    value: row.incidents,
    muted: row.key === "__notrecorded__",
  }));
  const lgaBarsTable = {
    columns: ["LGA", "Verified incidents", "Share", "Confirmed deaths"],
    rows: lgaRows.map((row) => [
      row.lga,
      row.incidents,
      selectedSinceRows.length > 0 ? `${Math.round((row.incidents / selectedSinceRows.length) * 100)}%` : "0%",
      row.deaths,
    ]),
  };

  const selectedInfo = selected ? infos.get(selected) : undefined;
  const selectedZone = selected ? selectedInfo?.zone || zoneOfState(selected) : "";
  const selectedVerified = selectedSinceRows.length;
  const selectedLast30 = selectedSinceRows.filter((row) => inLast30(row, asOf)).length;
  const selectedDeaths = sumDeaths(selectedSinceRows);
  const affected = lgaResult?.affected ?? 0;
  const totalLgas = geoLgas.length;

  const lgaBarsError = incidentsError ?? (lgaError ? "LGA boundaries could not be loaded" : null);
  const lgaBarsLoading = Boolean(selected) && lgaLoading;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1 className="page-title">States and local government areas</h1>
          <p className="page-sub">Risk by state, with local government drill-down</p>
        </div>
        <p className="page-note">Click a state to drill down</p>
      </div>

      <ScopeBar
        filters={filters}
        asOf={asOf}
        periodNote="applies to national incident and death maps"
        categoryNote="applies to incident counts"
        statusNote="applies to incident counts"
      />

      <div className="states-top">
        <ChartCard
          title="Nigeria"
          subtitle={measureLabel}
          error={mapError ?? statesGeoError}
          isLoading={!statesReady && !mapError && !statesGeoError}
          option={nationalOption}
          table={nationalTable}
          ariaLabel="Choropleth map of Nigeria by state. Select a state to drill down to its LGA boundaries."
          className="map-card states-national-card"
          chartClassName="map-chart map-chart-states"
          onSelect={onSelectState}
          testId="states-national-map"
          toolbar={
            <ToggleGroup<Measure>
              value={measure}
              onChange={setMeasure}
              label="Map measure"
              options={[
                { value: "risk", label: "Risk level" },
                { value: "incidents", label: `Incidents, ${range.shortLabel}` },
                { value: "deaths", label: "Confirmed deaths" },
              ]}
            />
          }
          footer={
            <>
              <div className="map-foot">
                <MapLegend items={legendItems} />
                <StateJumpSelect
                  value={selected}
                  onChange={onSelectState}
                  label="Select a state"
                  placeholder="Select a state…"
                />
              </div>
              {riskHistory.length === 0 && !firstTabError(dataset, ["riskHistory"]) ? (
                <p className="card-note card-empty-note">No approved risk levels yet.</p>
              ) : null}
            </>
          }
        />

        <section className="card state-panel" data-testid="state-panel">
          <header className="state-panel-head">
            <div className="state-panel-title">
              {selected ? (
                <>
                  <div className="state-title-row">
                    <h2 className="state-name">{selected}</h2>
                    <RiskPill level={selectedInfo?.risk ?? "Not assessed"} />
                  </div>
                  <p className="state-sub">
                    {selectedZone} · {totalLgas > 0 ? `${totalLgas} LGAs` : "LGAs loading…"}
                    {selectedRank > 0 ? ` · Rank ${selectedRank} of ${rankingBase.length}` : ""}
                  </p>
                  <p className="state-meta">
                    {selectedInfo?.riskApproved ? `Risk approved ${formatDay(selectedInfo.riskApproved)}` : "Risk date not recorded"}
                    {" · "}
                    {selectedInfo?.lastIncident ? `Last incident ${formatDay(selectedInfo.lastIncident)}` : "No incident recorded"}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="state-name">Select a state</h2>
                  <p className="state-sub">Local government drill-down</p>
                </>
              )}
            </div>
            <StateJumpSelect value={selected} onChange={onSelectState} label="State" placeholder="Choose a state…" />
          </header>

          {!selected ? (
            <p className="state-empty">
              Select a state to see its LGA boundaries, verified incidents and confirmed deaths.
            </p>
          ) : (
            <>
              <div className="state-map-block" data-testid="lga-map">
                {incidentsError ? (
                  <p className="card-state" role="status">
                    Data temporarily unavailable
                  </p>
                ) : lgaLoading ? (
                  <div className="skeleton-block" aria-live="polite">
                    <span className="sr-only">Loading LGA boundaries…</span>
                  </div>
                ) : lgaError ? (
                  <p className="card-state" role="status">
                    LGA boundaries could not be loaded
                  </p>
                ) : lgaOption ? (
                  <>
                    {showLgaTable ? (
                      <DataTable table={lgaTable} />
                    ) : (
                      <EChart
                        option={lgaOption}
                        ariaLabel={`Local government areas of ${selected} shaded by verified incidents since 1 July`}
                        className="map-chart map-chart-lga"
                      />
                    )}
                    <div className="lga-map-foot">
                      <MapLegend items={lgaLegend} />
                      <button
                        type="button"
                        className="link-btn table-toggle"
                        aria-pressed={showLgaTable}
                        onClick={() => setShowLgaTable((value) => !value)}
                      >
                        {showLgaTable ? "View as map" : "View as table"}
                      </button>
                    </div>
                    <p className="lga-caption">Verified incidents since 1 Jul</p>
                    <p className="lga-note">
                      LGAs are published 72 hours after an incident unless hidden for safety. “Not recorded” incidents
                      stay in state totals but cannot be mapped.
                    </p>
                  </>
                ) : null}
              </div>

              <dl className="state-stats">
                <div className="state-stat">
                  <dd className="stat-value">{number(selectedVerified)}</dd>
                  <dt className="stat-label">Verified since 1 Jul</dt>
                </div>
                <div className="state-stat">
                  <dd className="stat-value">{number(selectedLast30)}</dd>
                  <dt className="stat-label">Last 30 days</dt>
                </div>
                <div className="state-stat">
                  <dd className="stat-value">{number(selectedDeaths)}</dd>
                  <dt className="stat-label">Deaths</dt>
                </div>
                <div className="state-stat">
                  <dd className="stat-value">
                    {lgaGeo ? number(affected) : "—"}
                    <span className="stat-denom"> of {lgaGeo ? totalLgas : "…"}</span>
                  </dd>
                  <dt className="stat-label">LGAs affected</dt>
                </div>
              </dl>
              <p className="card-note state-stats-note">
                State drill-down uses the full window since 1 Jul 2026 with the current Category and Status filters.
              </p>
            </>
          )}
        </section>
      </div>

      <div className="states-lower">
        <ChartCard
          title="LGAs in the selected state"
          subtitle={selected ? "Full window · Since 1 Jul · Verified" : undefined}
          error={lgaBarsError}
          isLoading={lgaBarsLoading}
          table={selected && lgaResult ? lgaBarsTable : null}
          emptyText="No verified incidents in this period"
          className="states-lgas"
          footer={
            selected && lgaResult && lgaResult.rows.length > 0 ? (
              <p className="card-note">
                Shares use {selectedSinceRows.length} verified incidents with a recorded or unrecorded LGA.
              </p>
            ) : null
          }
        >
          {!selected ? (
            <p className="inline-empty">Select a state to see its LGAs.</p>
          ) : lgaResult && lgaResult.rows.length > 0 ? (
            <PillBars items={lgaBarItems} total={selectedSinceRows.length} />
          ) : null}
        </ChartCard>

        <Card
          title="State ranking"
          subtitle={`${Math.min(showAllRanking ? scope.length : 10, scope.length)} of ${scope.length} · Full window since 1 Jul · Verified`}
          className="states-ranking"
          testId="state-ranking"
          right={
            rankingBase.length > 10 ? (
              <button
                type="button"
                className="link-btn table-toggle"
                aria-pressed={showAllRanking}
                onClick={() => setShowAllRanking((value) => !value)}
              >
                {showAllRanking ? "Show top 10" : `Show all ${rankingBase.length}`}
              </button>
            ) : null
          }
        >
          {incidentsError || stateAggError ? (
            <p className="card-state" role="status">
              Data temporarily unavailable
            </p>
          ) : (
            <div className="table-scroll">
              <table className="data-table compact-table ranking-table">
                <thead>
                  <tr>
                    {(
                      [
                        ["state", "State"],
                        ["zone", "Zone"],
                        ["risk", "Risk level"],
                        ["verified", "Verified"],
                        ["last30", "30 days"],
                        ["deaths", "Deaths"],
                      ] as [SortKey, string][]
                    ).map(([key, label]) => (
                      <th
                        key={key}
                        scope="col"
                        aria-sort={ariaSort(key)}
                        className={["verified", "last30", "deaths"].includes(key) ? "num" : ""}
                      >
                        <button type="button" className="sort-btn" onClick={() => toggleSort(key)}>
                          {label}
                          <span className="sort-mark" aria-hidden="true">
                            {sort.key === key ? (sort.dir === "asc" ? "↑" : "↓") : ""}
                          </span>
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedRanking.map((row) => (
                    <tr key={row.state} className={row.state === selected ? "is-selected-row" : ""}>
                      <th scope="row">
                        <button type="button" className="link-btn state-link" onClick={() => onSelectState(row.state)}>
                          {row.state}
                        </button>
                      </th>
                      <td>{row.zone}</td>
                      <td>
                        <RiskPill level={row.risk} />
                      </td>
                      <td className="num">{number(row.verified)}</td>
                      <td className="num">{number(row.last30)}</td>
                      <td className="num">{number(row.deaths)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <ChartCard
          title="By zone"
          subtitle="Full window · Since 1 Jul · Verified"
          error={incidentsError}
          table={
            hasZoneData
              ? {
                  columns: ["Zone", "Verified incidents", "Share"],
                  rows: zoneRows.map((row) => [
                    row.zone,
                    row.count,
                    sinceRows.length > 0 ? `${Math.round((row.count / sinceRows.length) * 100)}%` : "0%",
                  ]),
                }
              : null
          }
          emptyText="No verified incidents in this period"
          className="states-zones"
          footer={
            hasZoneData ? (
              <p className="card-note">Shares of {sinceRows.length} verified incidents since 1 Jul 2026.</p>
            ) : null
          }
        >
          {zoneItems.length > 0 ? <PillBars items={zoneItems} total={sinceRows.length} /> : null}
        </ChartCard>
      </div>

      <p className="map-credit">
        Boundaries: GRID3 Nigeria (CC BY 4.0). State and LGA boundaries are shown from the same source.
      </p>
      <p className="sr-only" aria-live="polite">
        {selected ? `${selected} selected.` : ""}
      </p>
    </>
  );
}
