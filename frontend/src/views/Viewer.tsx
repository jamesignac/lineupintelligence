import { useEffect, useState } from "react";
import { query, useApi } from "../api";
import type { LineupPage, ProfileHandler, Scope, Team, Unit } from "../types";
import { metricLabels } from "../types";
import {
  Empty,
  ExportButton,
  LineupTable,
  Loading,
  Notice,
  Pager,
} from "../components";
export function Viewer({
  scope,
  teams,
  onChoose,
  onProfile,
  initialTeam,
}: {
  scope: Scope;
  teams: Team[];
  onChoose: (u: Unit) => void;
  onProfile: ProfileHandler;
  initialTeam?: number;
}) {
  const params = new URLSearchParams(window.location.search);
  const [size, setSize] = useState(Number(params.get("unit_size")) || 5),
    [team, setTeam] = useState(
      initialTeam?.toString() ?? params.get("viewer_team") ?? "",
    ),
    [minPoss, setMinPoss] = useState(
      Number(params.get("viewer_min_poss")) || 0,
    ),
    [minMinutes, setMinMinutes] = useState(params.get("min_minutes") || ""),
    [search, setSearch] = useState(params.get("q") || "");
  const [sort, setSort] = useState(params.get("sort") || "minutes"),
    [direction, setDirection] = useState(params.get("direction") || "desc"),
    [page, setPage] = useState(1),
    [metric, setMetric] = useState(params.get("metric") || "net_rating"),
    [floor, setFloor] = useState(params.get("floor") || "");
  const scopeKey = query(scope, {
    size,
    team_id: team || undefined,
    min_poss: minPoss,
    min_minutes: Number(minMinutes) || 0,
    q: search,
    metric,
    floor: floor || undefined,
    sort,
    direction,
  });
  useEffect(() => setPage(1), [scopeKey]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    Object.entries({
      unit_size: size,
      viewer_team: team,
      viewer_min_poss: minPoss,
      min_minutes: minMinutes,
      q: search,
      metric,
      floor,
      sort,
      direction,
    }).forEach(([k, v]) => {
      if (v !== "") p.set(k, String(v));
      else p.delete(k);
    });
    window.history.replaceState(null, "", `?${p}`);
  }, [size, team, minPoss, minMinutes, search, metric, floor, sort, direction]);
  const data = useApi<LineupPage>(
    `/api/lineups?${scopeKey}&page=${page}&limit=20`,
  );
  const onSort = (key: string) => {
    setSort(key);
    setDirection(sort === key && direction === "desc" ? "asc" : "desc");
  };
  return (
    <section className="viewer panel">
      <div className="viewer-filter-row">
        <label>
          Unit size
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "player" : "players"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Team
          <select value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="">All teams</option>
            {teams
              .filter((t) => t.games || String(t.id) === team)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Minimum possessions
          <select
            value={minPoss}
            onChange={(e) => setMinPoss(Number(e.target.value))}
          >
            {[0, 1, 10, 20, 50, 100, 250].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? "All observed" : n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minimum minutes
          <input
            type="number"
            min="0"
            max="10000"
            placeholder="0"
            value={minMinutes}
            onChange={(e) => setMinMinutes(e.target.value)}
          />
        </label>
        <label>
          Sort by
          <select
            aria-label="Sort lineups by"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {Object.entries(metricLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Order
          <select
            aria-label="Lineup sort order"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
          >
            <option value="desc">Highest first</option>
            <option value="asc">Lowest first</option>
          </select>
        </label>
      </div>
      <div className="viewer-tools">
        <label className="search-input">
          <input
            aria-label="Search lineup players"
            placeholder="Search a player in any lineup"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="metric-filter">
          <label className="sr-only" htmlFor="metric-filter">
            Filter metric
          </label>
          <select
            id="metric-filter"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            {Object.entries(metricLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <span>≥</span>
          <input
            aria-label="Minimum metric value"
            type="number"
            placeholder="Any"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
          />
        </div>
        <ExportButton units={data.data?.items || []} />
      </div>
      <div className="table-context">
        <span>{size}-player units</span>
        <span>
          {data.data
            ? `${data.data.total.toLocaleString()} matching of ${data.data.observed_total.toLocaleString()} observed units`
            : "Loading observed units"}{" "}
          · percentiles require {data.data?.rank_min_poss || 20} possessions
        </span>
      </div>
      {data.loading ? (
        <Loading label="Finding qualifying lineups" />
      ) : data.error ? (
        <Notice error={data.error} retry={data.retry} />
      ) : data.data?.items.length ? (
        <LineupTable
          season={scope.season}
          units={data.data.items}
          onChoose={onChoose}
          onProfile={onProfile}
          sort={sort}
          direction={direction}
          onSort={onSort}
        />
      ) : (
        <Empty title="No lineups match these filters">
          Lower the sample threshold, change teams, or broaden the game period.
        </Empty>
      )}
      <Pager
        page={page}
        total={data.data?.total || 0}
        limit={20}
        onChange={setPage}
      />
    </section>
  );
}
