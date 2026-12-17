import { TeamSelect } from "../TeamSelect";
import { lineupShooting } from "../lineupShooting";
import { useEffect, useRef } from "react";
import { WowyCards, type LineupSelection } from "../Wowy";
import { ArrowLeftRight, Check } from "lucide-react";
import { query, number, signed, useApi } from "../api";
import type {
  Analysis,
  Player,
  ProfileHandler,
  Scope,
  Team,
  Unit,
} from "../types";
import { defaultMetrics, metricLabels, percentageMetrics } from "../types";
import {
  Empty,
  Loading,
  Notice,
  Percentile,
  PlayerAvatar,
  ShotChart,
} from "../components";

function CompareUnit({
  label,
  scope,
  teams,
  team,
  onTeam,
  lineup,
  onProfile,
}: {
  label: string;
  scope: Scope;
  teams: Team[];
  team: number;
  onTeam: (n: number) => void;
  lineup: LineupSelection;
  onProfile: ProfileHandler;
}) {
  const { players: selected, select: onSelect } = lineup;
  const roster = useApi<Player[]>(
    `/api/roster?${query(scope, { team_id: team })}`,
  );
  const loaded = useRef("");
  useEffect(() => {
    const key = `${team}:${scope.season}:${scope.season_type}`;
    if (roster.data?.length && loaded.current !== key) {
      loaded.current = key;
      if (!selected.length) onSelect(roster.data.slice(0, 3).map((p) => p.id));
    }
  }, [
    team,
    scope.season,
    scope.season_type,
    roster.data,
    selected.length,
    onSelect,
  ]);
  return (
    <div className="compare-builder" data-team={team}>
      <div className="section-heading">
        <h2>{label}</h2>
        <TeamSelect
          compact
          label={`${label} team`}
          teams={teams.filter((t) => t.games)}
          value={team}
          onChange={onTeam}
        />
      </div>
      <div className="compare-player-grid">
        {roster.loading ? (
          <Loading label="Loading players" />
        ) : roster.error ? (
          <Notice error={roster.error} />
        ) : (
          roster.data?.map((p) => (
            <button
              key={p.id}
              className={`compare-pick team-color ${selected.includes(p.id) ? "active" : ""}`}
              onClick={() =>
                onSelect(
                  selected.includes(p.id)
                    ? selected.filter((x) => x !== p.id)
                    : selected.length < 5
                      ? [...selected, p.id]
                      : selected,
                )
              }
              disabled={!selected.includes(p.id) && selected.length === 5}
              aria-pressed={selected.includes(p.id)}
            >
              {selected.includes(p.id) && <Check size={12} />}
              <PlayerAvatar
                id={p.id}
                name={p.name}
                season={scope.season}
                teamId={team}
                size="small"
              />
              <span>{p.name}</span>
            </button>
          ))
        )}
      </div>
      <p className="muted">
        {selected.length} of 5 selected ·{" "}
        <button
          className="text-button"
          disabled={!selected.length}
          onClick={() => onSelect([])}
        >
          Clear
        </button>
      </p>
      <div className="compare-profile-links">
        <WowyCards
          lineup={lineup}
          roster={roster.data ?? []}
          teamId={team}
          season={scope.season}
          onProfile={onProfile}
        />
      </div>
    </div>
  );
}

export function Compare({
  scope,
  teams,
  leftTeam,
  setLeftTeam,
  left,
  rightTeam,
  setRightTeam,
  right,
  onProfile,
}: {
  scope: Scope;
  teams: Team[];
  leftTeam: number;
  setLeftTeam: (n: number) => void;
  left: LineupSelection;
  rightTeam: number;
  setRightTeam: (n: number) => void;
  right: LineupSelection;
  onProfile: ProfileHandler;
}) {
  const a = useApi<Analysis>(
    left.players.length > 0
      ? `/api/analyze?${query(scope, { team_id: leftTeam, players: left.players.join(","), without: left.without.join(","), min_poss: 20 })}`
      : null,
  );
  const b = useApi<Analysis>(
    right.players.length > 0
      ? `/api/analyze?${query(scope, { team_id: rightTeam, players: right.players.join(","), without: right.without.join(","), min_poss: 20 })}`
      : null,
  );
  const u = a.data?.unit,
    v = b.data?.unit;
  const rows = [
    ...defaultMetrics,
    "minutes",
    "def_poss",
    "off_rating",
    "def_rating",
    "three_pct",
  ];
  return (
    <>
      <div className="compare-builders panel">
        <CompareUnit
          label="Lineup A"
          scope={scope}
          teams={teams}
          team={leftTeam}
          onTeam={(n) => {
            setLeftTeam(n);
            left.select([]);
          }}
          lineup={left}
          onProfile={onProfile}
        />
        <div className="versus">
          <ArrowLeftRight size={18} />
        </div>
        <CompareUnit
          label="Lineup B"
          scope={scope}
          teams={teams}
          team={rightTeam}
          onTeam={(n) => {
            setRightTeam(n);
            right.select([]);
          }}
          lineup={right}
          onProfile={onProfile}
        />
      </div>
      {!left.players.length || !right.players.length ? (
        <Empty title="Set up both sides">
          Choose 1–5 players for each lineup to compare their observed
          performance.
        </Empty>
      ) : a.loading || b.loading ? (
        <Loading label="Comparing lineups" />
      ) : a.error || b.error ? (
        <Notice
          error={a.error || b.error || ""}
          retry={() => {
            a.retry();
            b.retry();
          }}
        />
      ) : !u || !v ? (
        <Empty title="One unit has no minutes in this scope">
          Change the WITH and WITHOUT settings or broaden your filters.
        </Empty>
      ) : (
        <>
          <section className="comparison panel">
            <div className="comparison-title">
              <h2>Head to head</h2>
              <p className="muted">
                Same scope · 20-possession percentile minimum
                {left.players.length !== right.players.length
                  ? " · unit sizes have different peer pools"
                  : ""}
              </p>
            </div>
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>
                    A · {u.team.abbreviation} ·{" "}
                    {left.players.length - left.without.length} on /{" "}
                    {left.without.length} off
                  </th>
                  <th>
                    B · {v.team.abbreviation} ·{" "}
                    {right.players.length - right.without.length} on /{" "}
                    {right.without.length} off
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((key) => {
                  const av = u[key as keyof Unit] as number | null,
                    bv = v[key as keyof Unit] as number | null;
                  const lower = ["def_rating", "tov_pct"].includes(key),
                    isRate = ![
                      "minutes",
                      "off_poss",
                      "def_poss",
                      "pace",
                    ].includes(key);
                  return (
                    <tr key={key}>
                      <th>{metricLabels[key]}</th>
                      {[
                        [av, u],
                        [bv, v],
                      ].map(([val, unit], i) => (
                        <td
                          className={
                            isRate &&
                            av !== null &&
                            bv !== null &&
                            av !== bv &&
                            (i === 0 ? av : bv) ===
                              (lower ? Math.min(av, bv) : Math.max(av, bv))
                              ? "comparison-best"
                              : ""
                          }
                          key={i}
                        >
                          <strong>
                            {key === "net_rating"
                              ? signed(val as number | null)
                              : number(
                                  val as number | null,
                                  ["off_poss", "def_poss"].includes(key)
                                    ? 0
                                    : 1,
                                )}
                            {percentageMetrics.includes(key) && val !== null
                              ? "%"
                              : ""}
                          </strong>
                          {isRate && (
                            <Percentile
                              value={(unit as Unit).percentiles[key]}
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <div className="compare-charts panel">
            <ShotChart
              shooting={lineupShooting(a.data!.shooting, u.players)}
              teamId={leftTeam}
              season={scope.season}
              title={`A · ${u.team.abbreviation} shooting`}
            />
            <ShotChart
              shooting={lineupShooting(b.data!.shooting, v.players)}
              teamId={rightTeam}
              season={scope.season}
              title={`B · ${v.team.abbreviation} shooting`}
              compact
            />
          </div>
        </>
      )}
    </>
  );
}
